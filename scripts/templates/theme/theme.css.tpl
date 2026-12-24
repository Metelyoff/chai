/* TODO: the look of this world. */

/* How the answer tiles look in this theme. */
.theme-__ID__ {
  --tile-bg: #f4fbff;
  --tile-fg: #12314a;
  --tile-lip: #9fc3d6;
  --board-bg: #0a5068;
}

/* ── the scene ─────────────────────────────────────────────────────── */

.scene--__ID__ {
  background: linear-gradient(#53c0dc, #1486a8);
}

.scene--__ID__ .hero {
  position: absolute;
  left: 50%;
  bottom: 22%;
  width: min(40cqw, 46cqh);
  aspect-ratio: 1;
  margin-left: calc(min(40cqw, 46cqh) / -2);
}
.scene--__ID__ .hero .icon {
  width: 100%;
  height: 100%;
}

/*
 * A row of `--n` marks (set by `setMarks`). A few are as big as they like; many get smaller, and
 * the gaps with them, so the row never leaves the scene: 92cqw less the padding is its room.
 */
.scene--__ID__ .marks {
  --gap: min(2cqw, 10px, 28cqw / var(--n, 3));
  --mark: min(clamp(14px, 5cqmin, 30px), (92cqw - 24px) / var(--n, 3) - var(--gap));
  position: absolute;
  left: 50%;
  translate: -50% 0;
  display: flex;
  gap: var(--gap);
  padding: 6px 12px;
  border-radius: 999px;
  background: rgb(6 55 71 / 0.4);
}
/* Stages of the session, between the two round buttons. */
.scene--__ID__ .marks--groups {
  top: calc(var(--safe-t) + 14px);
}
/* Steps of the stage in play. */
.scene--__ID__ .marks--steps {
  bottom: 6%;
}
.scene--__ID__ .mark {
  width: var(--mark);
  aspect-ratio: 1;
  border-radius: 50%;
  background: #fff;
  opacity: 0.3;
}
.scene--__ID__ .mark[data-lit] {
  background: var(--sun);
  opacity: 1;
}

/* ── the menu card ─────────────────────────────────────────────────── */

.cover--__ID__ {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: linear-gradient(#53c0dc, #1486a8);
}
.cover--__ID__ .icon {
  width: 60%;
  height: 60%;
}
