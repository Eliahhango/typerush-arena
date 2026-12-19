import { useCallback, useEffect, useState } from "react";
import { X, Plus, Heart, Eye, Trash2, ChevronLeft, ChevronRight, Sparkles, Clock } from "lucide-react";
import { api } from "../services/api";

const TINTS = ["#0f2422", "#132038", "#231936", "#2b1e12", "#12262e"];
const CATEGORIES = ["Race Update", "Achievement", "Challenge", "Tip"];

export default function StoriesPanel({ user, onClose }) {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [viewerIdx, setViewerIdx] = useState(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("Race Update");
  const [permanent, setPermanent] = useState(false);
  const [tint, setTint] = useState(TINTS[0]);
  const [posting, setPosting] = useState(false);

  const loadStories = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getStories();
      setStories(data.stories || []);
    } catch (err) {
      setError(err.message || "Could not load stories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  const openStory = async (idx) => {
    setViewerIdx(idx);
    const story = stories[idx];
    if (!story) return;
    try {
      const res = await api.viewStory(story.id);
      setStories((prev) =>
        prev.map((s) => (s.id === story.id ? { ...s, viewCount: res.viewCount, viewedByMe: true } : s))
      );
    } catch {
      // non-fatal
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setError("");
    setPosting(true);
    try {
      const res = await api.createStory({ title, content, category, permanent, tint });
      setStories((prev) => [res.story, ...prev]);
      setTitle("");
      setContent("");
      setCreating(false);
    } catch (err) {
      setError(err.message || "Failed to publish story.");
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (storyId) => {
    try {
      const res = await api.likeStory(storyId);
      setStories((prev) =>
        prev.map((s) => (s.id === storyId ? { ...s, likeCount: res.likeCount, likedByMe: res.likedByMe } : s))
      );
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (storyId) => {
    try {
      await api.deleteStory(storyId);
      setStories((prev) => prev.filter((s) => s.id !== storyId));
      setViewerIdx(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const activeStory = viewerIdx !== null ? stories[viewerIdx] : null;

  return (
    <div className="overlay" onClick={onClose}>
      <section className="glass-card panel-card" onClick={(e) => e.stopPropagation()} aria-label="Stories">
        <header className="panel-head">
          <div className="panel-title">
            <div className="panel-icon teal">
              <Sparkles size={19} />
            </div>
            <div>
              <h2>Community Stories</h2>
              <p>Unlimited racing updates, achievements, challenges &amp; tips</p>
            </div>
          </div>

          <div className="panel-head-actions">
            {user && (
              <button
                type="button"
                className="btn-start sm"
                onClick={() => setCreating((v) => !v)}
              >
                <Plus size={15} />
                <span>{creating ? "Cancel" : "Post Story"}</span>
              </button>
            )}
            <button type="button" className="icon-close" onClick={onClose} aria-label="Close Stories">
              <X size={17} />
            </button>
          </div>
        </header>

        {error && <div className="panel-error">{error}</div>}

        {creating && (
          <form className="story-form" onSubmit={handlePublish}>
            <div className="story-form-row">
              <input
                type="text"
                required
                maxLength={80}
                placeholder="Story headline…"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
              />
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={3}
              maxLength={600}
              placeholder="Share your race victory, PB speed, challenge, or typing tip…"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
            <div className="story-form-foot">
              <div className="tint-picker">
                {TINTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`tint-dot ${tint === c ? "active" : ""}`}
                    style={{ background: c }}
                    onClick={() => setTint(c)}
                    aria-label={`Color ${c}`}
                  />
                ))}
                <label className="perm-check">
                  <input
                    type="checkbox"
                    checked={permanent}
                    onChange={(e) => setPermanent(e.target.checked)}
                  />
                  <span>Keep permanently (uncheck = 24h story)</span>
                </label>
              </div>
              <button type="submit" className="btn-start sm" disabled={posting}>
                {posting ? "Publishing…" : "Publish Story"}
              </button>
            </div>
          </form>
        )}

        <div className="panel-body">
          {loading ? (
            <p className="panel-empty">Loading stories…</p>
          ) : stories.length === 0 ? (
            <p className="panel-empty">
              No stories yet. {user ? "Publish the first racing story!" : "Sign in to share your story."}
            </p>
          ) : (
            <div className="stories-grid">
              {stories.map((s, idx) => (
                <article
                  key={s.id}
                  className={`story-card ${s.viewedByMe ? "is-viewed" : ""}`}
                  style={{ background: s.tint || "#0f2422" }}
                  onClick={() => openStory(idx)}
                >
                  <div className="story-card-top">
                    <span className="story-cat">{s.category}</span>
                    <span className="story-exp">
                      <Clock size={11} /> {s.permanent ? "Permanent" : "24h"}
                    </span>
                  </div>
                  <h3>{s.title}</h3>
                  <p>{s.content}</p>
                  <div className="story-card-foot">
                    <div className="story-author">
                      <strong>{s.authorName}</strong>
                      {s.isPro && <span className="pro-badge">PRO</span>}
                      <small style={{ color: s.authorDivisionColor }}>{s.authorDivision}</small>
                    </div>
                    <div className="story-metrics">
                      <span><Eye size={13} /> {s.viewCount}</span>
                      <span><Heart size={13} fill={s.likedByMe ? "#f43f5e" : "none"} /> {s.likeCount}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Full Story Viewer Modal */}
        {activeStory && (
          <div className="overlay" onClick={() => setViewerIdx(null)}>
            <div
              className="glass-card story-viewer"
              style={{ background: activeStory.tint || "#0f2422" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="story-card-top">
                <span className="story-cat">{activeStory.category}</span>
                <button type="button" className="icon-close" onClick={() => setViewerIdx(null)}>
                  <X size={16} />
                </button>
              </div>
              <h2>{activeStory.title}</h2>
              <p className="story-viewer-body">{activeStory.content}</p>

              <div className="story-viewer-foot">
                <div className="story-author">
                  <strong>{activeStory.authorName}</strong>
                  {activeStory.isPro && <span className="pro-badge">PRO</span>}
                  <small>{activeStory.authorDivision} Division</small>
                </div>

                <div className="story-viewer-actions">
                  <button
                    type="button"
                    className={`story-act-btn ${activeStory.likedByMe ? "is-liked" : ""}`}
                    onClick={() => handleLike(activeStory.id)}
                  >
                    <Heart size={15} fill={activeStory.likedByMe ? "#f43f5e" : "none"} />
                    <span>{activeStory.likeCount}</span>
                  </button>
                  {activeStory.canDelete && (
                    <button
                      type="button"
                      className="story-act-btn is-del"
                      onClick={() => handleDelete(activeStory.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-close"
                    disabled={viewerIdx <= 0}
                    onClick={() => openStory(Math.max(0, viewerIdx - 1))}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-close"
                    disabled={viewerIdx >= stories.length - 1}
                    onClick={() => openStory(Math.min(stories.length - 1, viewerIdx + 1))}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
