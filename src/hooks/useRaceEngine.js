import { useCallback, useEffect, useRef, useState } from "react";
import { CARS, DIFFICULTIES, OPPONENT_CARS, OPPONENT_NAMES, PASSAGES, THEMES } from "../game/data";
import { evaluateAchievements } from "../game/achievements";
import { soundEngine } from "../game/audio";
import { RaceRenderer } from "../game/renderer";
import { api, getToken } from "../services/api";

const DEMO_SAVE_KEY = "typerush_demo_v1";
const PROD_WS_FALLBACK = "wss://typerush-arena-backend-production.up.railway.app";

function getWsUrl() {
  const envUrl = String(import.meta.env.VITE_WS_URL || "").trim().replace(/\/$/, "");
  if (envUrl) {
    if (/^wss?:\/\//i.test(envUrl)) return envUrl;
    return envUrl.replace(/^https:\/\//i, "wss://").replace(/^http:\/\//i, "ws://");
  }
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return "ws://127.0.0.1:3001";
    }
    return PROD_WS_FALLBACK;
  }
  return "ws://127.0.0.1:3001";
}

const WS_URL = getWsUrl();
const NITRO_KEYS_NEEDED = 18;
const NITRO_DURATION_SEC = 2.6;

function getDefaultDemoSave() {
  return {
    cash: 1500,
    xp: 0,
    isPro: false,
    playerName: "Guest Driver",
    ownedCars: ["coral_gt"],
    equippedCar: "coral_gt",
    achievements: [],
    history: [],
    bestWpm: 0,
    wins: 0,
    races: 0
  };
}

function loadDemoSave() {
  const defaults = getDefaultDemoSave();
  try {
    const raw = localStorage.getItem(DEMO_SAVE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      isPro: false
    };
  } catch {
    return defaults;
  }
}

function userToSave(user, prevHistory = []) {
  if (!user) return getDefaultDemoSave();
  return {
    cash: Number.isFinite(user.cash) ? user.cash : 1500,
    xp: Number.isFinite(user.xp) ? user.xp : 0,
    isPro: Boolean(user.isPro),
    playerName: user.username || "Driver",
    ownedCars: Array.isArray(user.ownedCars) && user.ownedCars.length ? user.ownedCars : ["coral_gt"],
    equippedCar: user.equippedCar || "coral_gt",
    achievements: Array.isArray(user.achievements) ? user.achievements : [],
    history: prevHistory,
    bestWpm: Number(user.stats?.bestWpm || 0),
    wins: Number(user.stats?.wins || 0),
    races: Number(user.stats?.races || 0)
  };
}

export function getDriverLevel(xp = 0) {
  // Smooth curve: 500 XP per level early on
  const level = Math.floor(Math.sqrt(xp / 250)) + 1;
  const currentFloor = (level - 1) * (level - 1) * 250;
  const nextCeil = level * level * 250;
  const pct = Math.min(1, Math.max(0, (xp - currentFloor) / Math.max(1, nextCeil - currentFloor)));
  return { level, pct, nextCeil };
}

export function getCarById(id) {
  return CARS.find((c) => c.id === id) || CARS[0];
}

function buildRacers(difficultyId, playerCar) {
  const diff = DIFFICULTIES.find((d) => d.id === difficultyId) || DIFFICULTIES[1];
  const names = [...OPPONENT_NAMES].sort(() => Math.random() - 0.5).slice(0, 4);
  const oppLanes = [0, 1, 2, 4];

  const racers = oppLanes.map((lane, i) => ({
    lane,
    name: names[i],
    carName: ["Blue GT", "Pink Coupe", "Violet RS", "Silver Hatch"][i],
    car: OPPONENT_CARS[i % OPPONENT_CARS.length],
    isPlayer: false,
    baseWpm: diff.min + Math.random() * (diff.max - diff.min),
    currentWpm: 0,
    progress: 0,
    visualProgress: 0,
    finishTime: null,
    place: 1,
    braking: false,
    pitch: 0,
    wobblePhase: Math.random() * Math.PI * 2,
    typoTimer: 0,
    nextTypoAt: 3.5 + Math.random() * 5.5
  }));

  racers.push({
    lane: 3,
    name: "You",
    carName: playerCar.name,
    car: playerCar,
    isPlayer: true,
    baseWpm: 0,
    currentWpm: 0,
    progress: 0,
    visualProgress: 0,
    finishTime: null,
    place: 5,
    braking: false,
    pitch: 0
  });

  return racers.sort((a, b) => a.lane - b.lane);
}

function computePlaces(racers) {
  const sorted = [...racers].sort((a, b) => {
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
    if (a.finishTime !== null) return -1;
    if (b.finishTime !== null) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((r, idx) => {
    r.place = idx + 1;
  });
  return sorted;
}

export function useRaceEngine({
  user = null,
  isDemo = false,
  onUserUpdated = null,
  anyModalOpen = false,
  onCloseModals = null
} = {}) {
  const [save, setSave] = useState(() => (!isDemo && user ? userToSave(user) : loadDemoSave()));
  const [difficulty, setDifficulty] = useState("medium");
  const [theme, setTheme] = useState("rainy");
  const [passageChoice, setPassageChoice] = useState("random");
  const [customText, setCustomText] = useState("");
  const [raceMode, setRaceMode] = useState("solo"); // solo | online
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [onlineStatus, setOnlineStatus] = useState(""); // "" | connecting | waiting | live | error
  const [onlineError, setOnlineError] = useState("");
  const [lobbyNotice, setLobbyNotice] = useState("");
  const [lobbyRoom, setLobbyRoom] = useState(null);
  const [myClientId, setMyClientId] = useState("");
  const [loadingStage, setLoadingStage] = useState("");
  const [activeRoomCode, setActiveRoomCode] = useState("");
  const [soundOn, setSoundOn] = useState(true);

  const [phase, setPhase] = useState("lobby");
  const [showGarage, setShowGarage] = useState(false);
  const [passage, setPassage] = useState(PASSAGES[0]);
  const [typedIndex, setTypedIndex] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [streak, setStreak] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [rank, setRank] = useState(5);
  const [gapMeters, setGapMeters] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [progress, setProgress] = useState(0);
  const [nitroCharge, setNitroCharge] = useState(0);
  const [nitroActive, setNitroActive] = useState(false);
  const [countdownState, setCountdownState] = useState(null);
  const [results, setResults] = useState(null);

  const canvasRef = useRef(null);
  const hiddenInputRef = useRef(null);
  const timersRef = useRef([]);
  const wsRef = useRef(null);
  const onlineClientIdRef = useRef(null);
  const lastWsSendRef = useRef(0);
  const saveRef = useRef(save);

  const simRef = useRef({
    phase: "lobby",
    theme: "rainy",
    difficulty: "medium",
    passage: PASSAGES[0],
    passageLength: PASSAGES[0].length,
    typedIndex: 0,
    hasError: false,
    mistakes: 0,
    totalKeystrokes: 0,
    streak: 0,
    maxStreak: 0,
    nitroCharge: 0,
    nitroActive: false,
    nitroRemaining: 0,
    startTime: 0,
    elapsedSec: 0,
    displayWpm: 0,
    targetWpm: 0,
    wpmHistory: [],
    lastSampleAt: 0,
    ghostProgress: 0,
    ghostWpm: 0,
    lastPlace: 5,
    missedKeys: {},
    callouts: [],
    onThunder: () => soundEngine.playThunder(),
    racers: buildRacers("medium", getCarById(save.equippedCar))
  });

  useEffect(() => {
    if (!isDemo && user) {
      setSave((prev) => userToSave(user, prev.history));
      const car = getCarById(user.equippedCar || "coral_gt");
      const player = simRef.current.racers.find((r) => r.isPlayer);
      if (player) {
        player.car = car;
        player.carName = car.name;
      }
    } else if (isDemo) {
      setSave(loadDemoSave());
    }
  }, [user, isDemo]);

  useEffect(() => {
    saveRef.current = save;
    if (!isDemo) return;
    try {
      localStorage.setItem(DEMO_SAVE_KEY, JSON.stringify(save));
    } catch {
      // ignore storage quota errors
    }
  }, [save, isDemo]);

  useEffect(() => {
    simRef.current.theme = theme;
  }, [theme]);

  useEffect(() => {
    simRef.current.difficulty = difficulty;
  }, [difficulty]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  };

  const pushCallout = useCallback((text, color = "#38bdf8") => {
    simRef.current.callouts.push({
      text,
      color,
      y: 0,
      ox: (Math.random() - 0.5) * 32,
      life: 1.15
    });
  }, []);

  const closeSocket = useCallback(() => {
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === 1) {
          wsRef.current.send(JSON.stringify({ type: "leave" }));
        }
        wsRef.current.close();
      } catch {
        // ignore close errors
      }
      wsRef.current = null;
    }
    onlineClientIdRef.current = null;
    setOnlineStatus("");
    setActiveRoomCode("");
    setLobbyRoom(null);
    setMyClientId("");
    setLobbyNotice("");
    setLoadingStage("");
  }, []);

  const returnToLobby = useCallback(() => {
    clearTimers();
    closeSocket();
    const sim = simRef.current;
    sim.phase = "lobby";
    sim.isOnline = false;
    sim.nitroActive = false;
    sim.nitroRemaining = 0;
    sim.hasError = false;
    sim.displayWpm = 0;
    sim.targetWpm = 0;
    soundEngine.fadeOutContinuous();
    setPhase("lobby");
    setResults(null);
    setShowGarage(false);
    setCountdownState(null);
    setHasError(false);
    setNitroActive(false);
    setNitroCharge(0);
    setWpm(0);
    setProgress(0);
    setElapsedSec(0);
    setStreak(0);
    setMistakes(0);
    setTypedIndex(0);
  }, [closeSocket]);

  const triggerNitro = useCallback(() => {
    const sim = simRef.current;
    if (sim.phase !== "racing") return;
    if (sim.nitroActive || sim.nitroCharge < 1) return;

    const activeCar = getCarById(saveRef.current.equippedCar);
    sim.nitroActive = true;
    sim.nitroRemaining = activeCar.nitroDuration || NITRO_DURATION_SEC;
    sim.nitroCharge = 0;
    setNitroActive(true);
    setNitroCharge(0);
    pushCallout(`NITRO BOOST! (${activeCar.nitroMult?.toFixed(2) || "1.38"}x)`, "#38bdf8");
    soundEngine.playNitro();
  }, [pushCallout]);

  const finishRace = useCallback(() => {
    const sim = simRef.current;
    if (sim.phase === "finished") return;
    sim.phase = "finished";
    sim.nitroActive = false;
    sim.nitroRemaining = 0;

    const player = sim.racers.find((r) => r.isPlayer);
    if (player) {
      player.progress = 1;
      player.visualProgress = 1;
      player.finishTime = sim.elapsedSec;
    }

    const ordered = computePlaces(sim.racers);
    const playerCar = getCarById(saveRef.current.equippedCar);
    const carPower = playerCar.power || 1;
    const minutes = Math.max(0.01, sim.elapsedSec / 60);
    const rawFinalWpm = (sim.typedIndex / 5) / minutes;
    const finalWpm = rawFinalWpm * carPower;
    const accuracy =
      sim.totalKeystrokes > 0
        ? Math.max(0, Math.min(100, ((sim.totalKeystrokes - sim.mistakes) / sim.totalKeystrokes) * 100))
        : 100;

    const place = player ? player.place : 1;
    const placeBonus = [1100, 750, 520, 350, 220][place - 1] || 200;
    const speedBonus = Math.round(finalWpm * 6.5);
    const accBonus = Math.round((accuracy / 100) * 180);
    const streakBonus = Math.round(sim.maxStreak * 3.5);
    const prevSave = saveRef.current;
    const proMult = prevSave.isPro ? 1.25 : 1;
    const earned = Math.round((placeBonus + speedBonus + accBonus + streakBonus) * proMult);
    const xpEarned = Math.round((120 + finalWpm * 2.5 + (place === 1 ? 140 : 40)) * proMult);

    if (sim.isOnline && wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(
        JSON.stringify({
          type: "finish",
          wpm: finalWpm,
          timeSec: sim.elapsedSec
        })
      );
    }
    const isNewBest = finalWpm > prevSave.bestWpm;
    const nextRaces = prevSave.races + 1;
    const { allIds, newlyUnlocked } = evaluateAchievements(prevSave.achievements || [], {
      place,
      accuracy,
      wpm: finalWpm,
      maxStreak: sim.maxStreak,
      ownedCount: prevSave.ownedCars.length,
      totalRaces: nextRaces
    });

    const recentEntry = {
      place,
      wpm: Number(finalWpm.toFixed(1)),
      accuracy: Number(accuracy.toFixed(1)),
      ts: Date.now()
    };
    const nextHistory = [recentEntry, ...(prevSave.history || [])].slice(0, 5);

    setSave({
      ...prevSave,
      cash: prevSave.cash + earned,
      xp: (prevSave.xp || 0) + xpEarned,
      achievements: allIds,
      history: nextHistory,
      races: nextRaces,
      wins: prevSave.wins + (place === 1 ? 1 : 0),
      bestWpm: isNewBest ? finalWpm : prevSave.bestWpm
    });

    soundEngine.playFinish(place);
    setPhase("finished");
    setProgress(1);
    setRank(place);
    setNitroActive(false);

    const historySnap = [...sim.wpmHistory, Math.round(finalWpm * 10) / 10];
    const missedKeyList = Object.entries(sim.missedKeys || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key, count]) => ({ key, count }));

    const payload = {
      place,
      totalRacers: sim.racers.length,
      timeSec: sim.elapsedSec,
      wpm: finalWpm,
      accuracy,
      earned,
      xpEarned,
      streakBonus,
      maxStreak: sim.maxStreak,
      wpmHistory: historySnap,
      missedKeys: missedKeyList,
      newAchievements: newlyUnlocked,
      leagueDelta: null,
      promoted: false,
      newDivision: "",
      isNewBest,
      leaderboard: ordered.map((r) => ({
        lane: r.lane,
        place: r.place,
        name: r.name,
        carName: r.carName,
        isPlayer: r.isPlayer,
        progress: r.progress,
        finishTime: r.finishTime,
        wpm: r.isPlayer ? finalWpm : r.currentWpm
      }))
    };

    setLoadingStage("results");

    const finalize = (finalPayload) => {
      timersRef.current.push(
        setTimeout(() => {
          setLoadingStage("");
          setResults(finalPayload);
        }, 420)
      );
    };

    // Persist real race stats & league points to backend when authenticated (never in /demo)
    if (!isDemo && user && getToken()) {
      api
        .recordRace({
          place,
          wpm: finalWpm,
          accuracy,
          timeSec: sim.elapsedSec,
          maxStreak: sim.maxStreak,
          isOnline: Boolean(sim.isOnline),
          roomCode: activeRoomCode || null
        })
        .then((res) => {
          if (res?.user) {
            onUserUpdated?.(res.user);
          }
          finalize({
            ...payload,
            earned: typeof res?.earned === "number" ? res.earned : payload.earned,
            xpEarned: typeof res?.xpEarned === "number" ? res.xpEarned : payload.xpEarned,
            leagueDelta: res?.league?.leagueDelta ?? null,
            promoted: Boolean(res?.league?.promoted),
            newDivision: res?.league?.newDivision || ""
          });
        })
        .catch(() => finalize(payload));
    } else {
      finalize(payload);
    }
  }, [activeRoomCode, isDemo, onUserUpdated, user]);

  const applyOnlineRoom = useCallback((room) => {
    const sim = simRef.current;
    if (!room || !Array.isArray(room.racers)) return;
    const myId = onlineClientIdRef.current;
    const isPreRace = room.phase === "waiting" || room.phase === "countdown";
    const prevById = new Map(sim.racers.map((r) => [r.id, r]));

    // Keep player pinned to lane 3; place friends in adjacent center lanes first (2, 4, 1, 0)
    const me = room.racers.find((r) => r.id === myId);
    const others = room.racers.filter((r) => r.id !== myId);
    const oppLanes = [2, 4, 1, 0];

    const mapped = others.slice(0, 4).map((r, i) => {
      const carObj = getCarById(r.carId);
      const prev = isPreRace ? null : prevById.get(r.id);
      const prog = isPreRace ? 0 : Math.max(0, Math.min(1, Number(r.progress) || 0));
      return {
        id: r.id,
        lane: oppLanes[i],
        name: r.isBot ? r.name : `${r.name} (LIVE)`,
        carName: carObj.name,
        car: carObj,
        isPlayer: false,
        isPro: Boolean(r.isPro),
        isBot: Boolean(r.isBot),
        baseWpm: r.wpm || 50,
        currentWpm: isPreRace ? 0 : r.wpm || 0,
        progress: prog,
        visualProgress: prev ? prev.visualProgress : prog,
        finishTime: isPreRace ? null : r.finishTime ?? null,
        place: prev ? prev.place : i + 1,
        braking: isPreRace ? false : Boolean(r.braking),
        pitch: prev ? prev.pitch : 0
      };
    });

    if (me) {
      const myCar = getCarById(saveRef.current.equippedCar);
      // Only reuse local player progress if same online session AND race is already underway
      const prevMe = !isPreRace ? sim.racers.find((r) => r.isPlayer && r.id === me.id) : null;
      mapped.push({
        id: me.id,
        lane: 3,
        name: me.name || saveRef.current.playerName || "You",
        carName: myCar.name,
        car: myCar,
        isPlayer: true,
        isPro: Boolean(saveRef.current.isPro),
        baseWpm: 0,
        currentWpm: prevMe ? prevMe.currentWpm : 0,
        progress: prevMe ? prevMe.progress : 0,
        visualProgress: prevMe ? prevMe.visualProgress : 0,
        finishTime: prevMe ? prevMe.finishTime : null,
        place: prevMe ? prevMe.place : mapped.length + 1,
        braking: isPreRace ? false : Boolean(sim.hasError),
        pitch: prevMe ? prevMe.pitch : 0
      });
    }

    sim.racers = mapped.sort((a, b) => a.lane - b.lane);
  }, []);

  const openOnlineLobby = useCallback(
    (action, requestedCode = "") => {
      clearTimers();
      closeSocket();
      setOnlineError("");
      setLobbyNotice("");
      setLoadingStage(action === "create" ? "create_room" : "join_room");

      const playerCar = getCarById(saveRef.current.equippedCar);
      const sim = simRef.current;
      sim.isOnline = true;
      sim.phase = "waiting";
      sim.theme = theme;
      sim.difficulty = difficulty;
      sim.typedIndex = 0;
      sim.hasError = false;
      sim.mistakes = 0;
      sim.totalKeystrokes = 0;
      sim.streak = 0;
      sim.maxStreak = 0;
      sim.nitroCharge = 0;
      sim.nitroActive = false;
      sim.nitroRemaining = 0;
      sim.elapsedSec = 0;
      sim.displayWpm = 0;
      sim.targetWpm = 0;
      sim.wpmHistory = [];
      sim.lastSampleAt = 0;
      sim.ghostProgress = 0;
      sim.ghostWpm = saveRef.current.bestWpm || 0;
      sim.lastPlace = 5;
      sim.missedKeys = {};
      sim.callouts = [];
      sim.racers = [];

      setOnlineStatus("connecting");
      setTypedIndex(0);
      setHasError(false);
      setStreak(0);
      setMistakes(0);
      setWpm(0);
      setRank(5);
      setGapMeters(0);
      setElapsedSec(0);
      setProgress(0);
      setNitroCharge(0);
      setNitroActive(false);
      setResults(null);
      setShowGarage(false);

      let ws;
      try {
        ws = new WebSocket(WS_URL);
      } catch {
        setLoadingStage("");
        setOnlineStatus("error");
        setOnlineError("Could not connect to multiplayer server.");
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        const token = getToken();
        if (action === "create") {
          ws.send(
            JSON.stringify({
              type: "create_room",
              token,
              name: saveRef.current.playerName || "ProDriver",
              carId: playerCar.id,
              isPro: Boolean(saveRef.current.isPro),
              difficulty,
              theme,
              fillWithBots: true
            })
          );
        } else {
          ws.send(
            JSON.stringify({
              type: "join_room",
              token,
              roomCode: requestedCode.trim().toUpperCase(),
              name: saveRef.current.playerName || "Driver",
              carId: playerCar.id,
              isPro: Boolean(saveRef.current.isPro)
            })
          );
        }
      };

      ws.onerror = () => {
        setLoadingStage("");
        setOnlineStatus("error");
        setOnlineError("Multiplayer server offline — check Railway backend or run npm run server.");
        sim.phase = "lobby";
        setPhase("lobby");
      };

      ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }

        if (msg.type === "welcome") {
          onlineClientIdRef.current = msg.clientId;
          setMyClientId(msg.clientId);
          return;
        }

        if (msg.type === "error") {
          setLoadingStage("");
          setOnlineError(msg.message || "Lobby action failed.");
          if (!lobbyRoom) {
            setOnlineStatus("error");
          }
          return;
        }

        if (msg.type === "kicked") {
          closeSocket();
          sim.phase = "lobby";
          sim.isOnline = false;
          setPhase("lobby");
          setLoadingStage("");
          setOnlineError(msg.message || "You were removed from the lobby by the host.");
          return;
        }

        if (msg.type === "lobby_joined") {
          onlineClientIdRef.current = msg.clientId;
          setMyClientId(msg.clientId);
          setActiveRoomCode(msg.room.code);
          setLobbyRoom(msg.room);
          setOnlineStatus("waiting");
          setLoadingStage("");
          sim.passage = msg.room.passage;
          sim.passageLength = msg.room.passage.length;
          setPassage(msg.room.passage);
          applyOnlineRoom(msg.room);
          setPhase("mp_lobby");
          return;
        }

        if (msg.type === "countdown") {
          sim.phase = "countdown";
          sim.typedIndex = 0;
          sim.hasError = false;
          sim.mistakes = 0;
          sim.totalKeystrokes = 0;
          sim.streak = 0;
          sim.maxStreak = 0;
          sim.elapsedSec = 0;
          sim.displayWpm = 0;
          sim.targetWpm = 0;
          if (msg.room?.passage) {
            sim.passage = msg.room.passage;
            sim.passageLength = msg.room.passage.length;
            setPassage(msg.room.passage);
          }
          setTypedIndex(0);
          setProgress(0);
          setHasError(false);
          setStreak(0);
          setMistakes(0);
          setWpm(0);
          setElapsedSec(0);
          setResults(null);
          setLobbyRoom(null);
          setLoadingStage("");
          applyOnlineRoom(msg.room);
          setPhase("countdown");
          setCountdownState({ mode: msg.step, text: msg.text });
          soundEngine.playCountdown(msg.step);
          return;
        }

        if (msg.type === "race_start") {
          sim.phase = "racing";
          sim.startTime = performance.now();
          sim.typedIndex = 0;
          sim.hasError = false;
          sim.mistakes = 0;
          sim.totalKeystrokes = 0;
          sim.streak = 0;
          sim.maxStreak = 0;
          sim.elapsedSec = 0;
          if (msg.room?.passage) {
            sim.passage = msg.room.passage;
            sim.passageLength = msg.room.passage.length;
            setPassage(msg.room.passage);
          }
          setTypedIndex(0);
          setProgress(0);
          setLobbyRoom(null);
          setLoadingStage("");
          applyOnlineRoom(msg.room);
          setPhase("racing");
          setOnlineStatus("live");
          setCountdownState({ mode: "go", text: "TYPE" });
          soundEngine.playCountdown("go");
          hiddenInputRef.current?.focus();
          timersRef.current.push(setTimeout(() => setCountdownState(null), 1000));
          return;
        }

        if (msg.type === "state") {
          if (msg.notice) setLobbyNotice(msg.notice);
          if (msg.room.phase === "waiting") {
            setLobbyRoom(msg.room);
          }
          applyOnlineRoom(msg.room);
        }
      };
    },
    [applyOnlineRoom, closeSocket, difficulty, lobbyRoom, theme]
  );

  const createOnlineRoom = useCallback(() => openOnlineLobby("create"), [openOnlineLobby]);
  const joinOnlineRoom = useCallback(() => openOnlineLobby("join", roomCodeInput), [openOnlineLobby, roomCodeInput]);

  const kickLobbyPlayer = useCallback((targetId) => {
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: "kick_player", targetId }));
    }
  }, []);

  const toggleLobbyBots = useCallback((fillWithBots) => {
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: "toggle_bots", fillWithBots }));
    }
  }, []);

  const startLobbyRace = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: "start_room" }));
    }
  }, []);

  const startOnlineRace = createOnlineRoom;

  const startNewRace = useCallback(() => {
    if (raceMode === "online") {
      startOnlineRace();
      return;
    }
    closeSocket();
    clearTimers();
    const cleanedCustom = customText.replace(/\s+/g, " ").trim();
    const chosenPassage =
      passageChoice === "custom" && cleanedCustom.length >= 12
        ? cleanedCustom
        : passageChoice === "random"
          ? PASSAGES[Math.floor(Math.random() * PASSAGES.length)]
          : PASSAGES[parseInt(passageChoice, 10)] || PASSAGES[0];

    const playerCar = getCarById(saveRef.current.equippedCar);
    const racers = buildRacers(difficulty, playerCar);

    const sim = simRef.current;
    sim.isOnline = false;
    sim.phase = "countdown";
    sim.theme = theme;
    sim.difficulty = difficulty;
    sim.passage = chosenPassage;
    sim.passageLength = chosenPassage.length;
    sim.typedIndex = 0;
    sim.hasError = false;
    sim.mistakes = 0;
    sim.totalKeystrokes = 0;
    sim.streak = 0;
    sim.maxStreak = 0;
    sim.nitroCharge = 0;
    sim.nitroActive = false;
    sim.nitroRemaining = 0;
    sim.elapsedSec = 0;
    sim.displayWpm = 0;
    sim.targetWpm = 0;
    sim.wpmHistory = [];
    sim.lastSampleAt = 0;
    sim.ghostProgress = 0;
    sim.ghostWpm = saveRef.current.bestWpm || 0;
    sim.lastPlace = 5;
    sim.missedKeys = {};
    sim.callouts = [];
    sim.racers = racers;

    setPassage(chosenPassage);
    setTypedIndex(0);
    setHasError(false);
    setStreak(0);
    setMistakes(0);
    setWpm(0);
    setRank(5);
    setGapMeters(0);
    setElapsedSec(0);
    setProgress(0);
    setNitroCharge(0);
    setNitroActive(false);
    setResults(null);
    setShowGarage(false);
    setPhase("countdown");

    setCountdownState({ mode: "ready", text: "READY" });
    soundEngine.playCountdown("ready");

    timersRef.current.push(
      setTimeout(() => {
        setCountdownState({ mode: "set", text: "SET" });
        soundEngine.playCountdown("set");
      }, 850)
    );

    timersRef.current.push(
      setTimeout(() => {
        setCountdownState({ mode: "go", text: "TYPE" });
        soundEngine.playCountdown("go");
        sim.phase = "racing";
        sim.startTime = performance.now();
        setPhase("racing");
        hiddenInputRef.current?.focus();
      }, 1700)
    );

    timersRef.current.push(setTimeout(() => setCountdownState(null), 2700));
  }, [closeSocket, customText, difficulty, passageChoice, raceMode, startOnlineRace, theme]);

  // 60fps simulation & renderer loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new RaceRenderer(canvas);

    const handleResize = () => renderer.resize();
    window.addEventListener("resize", handleResize);

    let rafId = 0;
    let lastFrame = performance.now();
    let lastHudSync = 0;

    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;
      const sim = simRef.current;
      const themeObj = THEMES[sim.theme] || THEMES.rainy;

      if (sim.phase === "racing") {
        sim.elapsedSec = (now - sim.startTime) / 1000;

        if (sim.nitroActive) {
          sim.nitroRemaining -= dt;
          if (sim.nitroRemaining <= 0) {
            sim.nitroActive = false;
            sim.nitroRemaining = 0;
            setNitroActive(false);
          }
        }

        const playerCar = getCarById(saveRef.current.equippedCar);
        const carPower = playerCar.power || 1;
        const mins = Math.max(0.015, sim.elapsedSec / 60);
        const rawWpm = (sim.typedIndex / 5) / mins;
        const nitroMult = sim.nitroActive ? (playerCar.nitroMult || 1.38) : 1;
        sim.targetWpm = sim.hasError ? rawWpm * 0.62 : rawWpm * carPower * nitroMult;
        sim.displayWpm += (sim.targetWpm - sim.displayWpm) * Math.min(1, dt * 8);

        sim.racers.forEach((r) => {
          if (r.isPlayer) {
            r.currentWpm = sim.displayWpm;
            r.visualProgress += (r.progress - r.visualProgress) * Math.min(1, dt * 10);
            return;
          }
          if (sim.isOnline) {
            // Remote humans & server bots: smoothly interpolate to server progress
            r.visualProgress += (r.progress - r.visualProgress) * Math.min(1, dt * 8);
            return;
          }
          if (r.finishTime !== null) {
            r.braking = false;
            return;
          }

          if (r.typoTimer > 0) {
            r.typoTimer -= dt;
            r.braking = true;
            r.currentWpm += (10 - r.currentWpm) * Math.min(1, dt * 6);
          } else {
            r.braking = false;
            if (sim.elapsedSec >= r.nextTypoAt) {
              r.typoTimer = 0.55 + Math.random() * 0.65;
              r.nextTypoAt = sim.elapsedSec + 4.5 + Math.random() * 7;
            }
            const wobble = Math.sin(sim.elapsedSec * 1.2 + r.wobblePhase) * 7.5;
            const lateSprint = r.progress > 0.72 ? 6.5 : 0;
            const targetOppWpm = Math.max(20, r.baseWpm + wobble + lateSprint);
            r.currentWpm += (targetOppWpm - r.currentWpm) * Math.min(1, dt * 2.8);
          }

          const charsPerSec = (r.currentWpm * 5) / 60;
          r.progress = Math.min(1, r.progress + (charsPerSec / sim.passageLength) * dt);
          r.visualProgress += (r.progress - r.visualProgress) * Math.min(1, dt * 8);
          if (r.progress >= 1 && r.finishTime === null) {
            r.finishTime = sim.elapsedSec;
            r.braking = false;
          }
        });

        computePlaces(sim.racers);
        const player = sim.racers.find((r) => r.isPlayer);
        const activeCar = player ? player.car : getCarById(saveRef.current.equippedCar);

        // Celebrate overtakes live on the track!
        if (player && sim.elapsedSec > 1.2 && player.place < sim.lastPlace) {
          if (player.place === 1) {
            pushCallout("TAKING THE LEAD! #1", "#fbbf24");
            soundEngine.playOvertake(true);
          } else {
            pushCallout(`OVERTAKE! #${player.place}`, "#34d399");
            soundEngine.playOvertake(false);
          }
          sim.lastPlace = player.place;
        } else if (player && player.place > sim.lastPlace) {
          sim.lastPlace = player.place;
        }

        soundEngine.updateTelemetry({
          phase: sim.phase,
          wpm: sim.displayWpm,
          braking: sim.hasError,
          isRainy: Boolean(themeObj.rain),
          pitchMult: activeCar.pitchMult || 1
        });

        // Sample WPM curve every 0.5s for the post-race sparkline
        if (sim.elapsedSec - sim.lastSampleAt >= 0.5) {
          sim.lastSampleAt = sim.elapsedSec;
          sim.wpmHistory.push(Math.round(sim.displayWpm * 10) / 10);
        }

        // Broadcast live progress to online room (~11 Hz)
        if (
          sim.isOnline &&
          wsRef.current &&
          wsRef.current.readyState === 1 &&
          now - lastWsSendRef.current >= 90
        ) {
          lastWsSendRef.current = now;
          wsRef.current.send(
            JSON.stringify({
              type: "progress",
              progress: player ? player.progress : 0,
              wpm: sim.displayWpm,
              braking: sim.hasError
            })
          );
        }

        // Advance personal best ghost pacer
        if (sim.ghostWpm > 5) {
          const ghostCps = (sim.ghostWpm * 5) / 60;
          sim.ghostProgress = Math.min(1, (ghostCps * sim.elapsedSec) / sim.passageLength);
        }

        if (now - lastHudSync > 60) {
          lastHudSync = now;
          setWpm(sim.displayWpm);
          setElapsedSec(sim.elapsedSec);
          if (player) {
            setRank(player.place);
            const ordered = computePlaces(sim.racers);
            const refRacer = player.place === 1 ? ordered[1] : ordered[0];
            if (refRacer) {
              setGapMeters(Math.round((player.progress - refRacer.progress) * 240));
            }
          }
        }
      } else {
        soundEngine.updateTelemetry({ phase: sim.phase, wpm: 0, braking: false, isRainy: false });
        if (sim.phase === "finished") {
          sim.displayWpm += (0 - sim.displayWpm) * Math.min(1, dt * 3.5);
          if (now - lastHudSync > 80) {
            lastHudSync = now;
            setWpm(sim.displayWpm);
          }
        }
      }

      renderer.drawScene(sim, dt);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      clearTimers();
      soundEngine.fadeOutContinuous();
    };
  }, [pushCallout]);

  // Global keyboard handler
  useEffect(() => {
    const onKeyDown = (e) => {
      const sim = simRef.current;

      const isTypingTarget = Boolean(
        e.target &&
          typeof e.target.closest === "function" &&
          e.target.closest("input, textarea, select, button, a, [contenteditable]")
      );

      if (e.key === "Enter" && !showGarage && !anyModalOpen && !isTypingTarget) {
        if (sim.phase === "lobby" || sim.phase === "finished") {
          e.preventDefault();
          startNewRace();
        }
        return;
      }

      if (e.key === "Escape") {
        if (showGarage || anyModalOpen) {
          setShowGarage(false);
          onCloseModals?.();
          return;
        }
        if (sim.phase === "racing" || sim.phase === "countdown") {
          e.preventDefault();
          returnToLobby();
          return;
        }
      }

      if (sim.phase !== "racing") return;

      if (e.key === "Tab" && sim.nitroCharge >= 1 && !sim.nitroActive) {
        e.preventDefault();
        triggerNitro();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Backspace") {
        e.preventDefault();
        if (sim.hasError) {
          sim.hasError = false;
          const player = sim.racers.find((r) => r.isPlayer);
          if (player) player.braking = false;
          setHasError(false);
          soundEngine.playBackspace();
        }
        return;
      }

      if (e.key.length !== 1) return;
      e.preventDefault();

      if (sim.hasError) {
        soundEngine.playError();
        return;
      }

      const expected = sim.passage[sim.typedIndex];
      sim.totalKeystrokes += 1;

      if (e.key === expected) {
        sim.typedIndex += 1;
        sim.streak += 1;
        sim.maxStreak = Math.max(sim.maxStreak, sim.streak);
        soundEngine.playKey(expected === " ");

        // Milestone streak callouts on canvas
        if (sim.streak === 15 || sim.streak === 30 || sim.streak === 50 || sim.streak === 80) {
          pushCallout(`${sim.streak}x STREAK!`, "#fbbf24");
        }

        const playerCar = getCarById(saveRef.current.equippedCar);
        const nitroKeys = playerCar.nitroKeys || NITRO_KEYS_NEEDED;
        const prevNitro = sim.nitroCharge;
        if (!sim.nitroActive && sim.nitroCharge < 1) {
          sim.nitroCharge = Math.min(1, sim.nitroCharge + 1 / nitroKeys);
          setNitroCharge(sim.nitroCharge);
          if (prevNitro < 1 && sim.nitroCharge >= 1) {
            pushCallout("NITRO READY! [TAB]", "#38bdf8");
          }
        }

        const player = sim.racers.find((r) => r.isPlayer);
        const safePassageLen = Math.max(1, sim.passageLength || sim.passage.length || 1);
        const powerBoost = playerCar.power || 1;
        // Nitro gives a real extra step per correct keystroke while active
        const nitroBonus = sim.nitroActive ? (playerCar.nitroMult || 1.38) - 1 : 0;
        const step = (1 / safePassageLen) * powerBoost * (1 + nitroBonus * 0.45);
        const nextTrackPct = Math.min(1, (player ? player.progress : 0) + step);
        if (player) {
          player.progress = nextTrackPct;
        }

        setTypedIndex(sim.typedIndex);
        setStreak(sim.streak);
        setProgress(nextTrackPct);

        if (nextTrackPct >= 1 || sim.typedIndex >= safePassageLen) {
          finishRace();
        }
      } else {
        sim.hasError = true;
        sim.mistakes += 1;
        sim.streak = 0;
        const missedLabel = expected === " " ? "Space" : expected;
        sim.missedKeys[missedLabel] = (sim.missedKeys[missedLabel] || 0) + 1;
        const player = sim.racers.find((r) => r.isPlayer);
        if (player) player.braking = true;
        setHasError(true);
        setMistakes(sim.mistakes);
        setStreak(0);
        soundEngine.playError();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [anyModalOpen, finishRace, onCloseModals, pushCallout, returnToLobby, showGarage, startNewRace, triggerNitro]);

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundEngine.setEnabled(next);
  };

  const syncPlayerCar = (carId) => {
    const car = getCarById(carId);
    const player = simRef.current.racers.find((r) => r.isPlayer);
    if (player) {
      player.car = car;
      player.carName = car.name;
    }
  };

  const handleEquipCar = async (carId) => {
    if (!isDemo && user && getToken()) {
      try {
        const res = await api.equipCar(carId);
        if (res?.user) {
          onUserUpdated?.(res.user);
          syncPlayerCar(res.user.equippedCar || carId);
        }
      } catch (err) {
        console.error("Failed to equip car:", err);
      }
      return;
    }
    setSave((prev) => ({ ...prev, equippedCar: carId }));
    syncPlayerCar(carId);
  };

  const handleBuyCar = async (car) => {
    if (!isDemo && user && getToken()) {
      try {
        const res = await api.buyCar(car.id);
        if (res?.user) {
          onUserUpdated?.(res.user);
          syncPlayerCar(res.user.equippedCar || car.id);
        }
      } catch (err) {
        console.error("Failed to purchase car:", err);
      }
      return;
    }
    setSave((prev) => {
      if (prev.cash < car.price || prev.ownedCars.includes(car.id)) return prev;
      syncPlayerCar(car.id);
      return {
        ...prev,
        cash: prev.cash - car.price,
        ownedCars: [...prev.ownedCars, car.id],
        equippedCar: car.id
      };
    });
  };

  const handleCloseGarage = () => {
    setShowGarage(false);
    if (phase === "finished" && !results) {
      simRef.current.phase = "lobby";
      setPhase("lobby");
    }
  };

  const handleSetPlayerName = (name) => {
    setSave((prev) => ({ ...prev, playerName: name.slice(0, 18) }));
  };

  return {
    canvasRef,
    hiddenInputRef,
    save,
    activeCar: getCarById(save.equippedCar),
    difficulty,
    setDifficulty,
    theme,
    setTheme,
    passageChoice,
    setPassageChoice,
    customText,
    setCustomText,
    raceMode,
    setRaceMode,
    roomCodeInput,
    setRoomCodeInput,
    onlineStatus,
    onlineError,
    lobbyNotice,
    lobbyRoom,
    myClientId,
    loadingStage,
    activeRoomCode,
    handleSetPlayerName,
    createOnlineRoom,
    joinOnlineRoom,
    kickLobbyPlayer,
    toggleLobbyBots,
    startLobbyRace,
    soundOn,
    handleToggleSound,
    phase,
    showGarage,
    setShowGarage,
    passage,
    typedIndex,
    hasError,
    streak,
    mistakes,
    wpm,
    rank,
    gapMeters,
    elapsedSec,
    progress,
    nitroCharge,
    nitroActive,
    countdownState,
    results,
    setResults,
    startNewRace,
    returnToLobby,
    triggerNitro,
    handleBuyCar,
    handleEquipCar,
    handleCloseGarage
  };
}
