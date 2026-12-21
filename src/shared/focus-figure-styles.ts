export const FOCUS_FIGURE_CSS = `/* 未白工位练习 · 共享小人动画（本地卡片 / DSH 宽版共用）
   分层：人体骨架 → 核心位置 → 能量环 → 品牌 Logo → 命中反馈。
   约束：每个元素只有一个 transform 控制者；颜色全部经宿主映射的 --ff-* 变量，不写死皮肤色。 */
.focus-figure {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  --ff-motion-duration: 110ms;
}

/* 桌子 / 键盘 / 椅子 */
.focus-figure__furniture {
  stroke: var(--ff-aux);
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: var(--ff-furniture-opacity, 1);
}
.focus-figure__soft { stroke-width: 1.2; opacity: var(--ff-soft-opacity, .62); }
.focus-figure__keys { opacity: 0; transition: opacity 180ms ease; }
.focus-figure__keys rect { fill: var(--ff-accent); }
.focus-figure.is-boss .focus-figure__keys { opacity: .9; }
.focus-figure.is-boss .focus-figure__keys rect:nth-child(2) { animation: focus-figure-typing 360ms steps(2, end) infinite; }
.focus-figure.is-boss .focus-figure__keys rect:nth-child(3) { animation: focus-figure-typing 440ms steps(2, end) 90ms infinite; }

/* 人体骨架层：躯干、骨盆、小腿各自只有一个 transform 控制者 */
.focus-figure__skeleton {
  stroke: var(--ff-stroke);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: var(--ff-skeleton-opacity, 1);
}
.focus-figure__torso-part,
.focus-figure__pelvis-part,
.focus-figure__shin-part,
.focus-figure__core-position {
  transition: transform var(--ff-motion-duration) linear;
}
.focus-figure__torso-part {
  transform-box: view-box;
  transform-origin: 96px 31px;
  transform: scaleY(var(--ff-torso-scale, 1));
}
.focus-figure__pelvis-part { transform: translateY(var(--ff-hip-shift, 0px)); }
.focus-figure__shin-part {
  transform-box: view-box;
  transform-origin: 71px 90px;
  transform: scaleY(var(--ff-shin-scale, 1));
}

/* 核心位置层：只负责跟骨盆一起升降，不被命中动画重挂载 */
.focus-figure__core-position { transform: translateY(var(--ff-hip-shift, 0px)); }
.focus-figure__aura { pointer-events: none; }

/* 能量环层：各元素自己管理 opacity / transform，不与位置层抢属性 */
.focus-figure__halo {
  fill: rgb(var(--ff-accent-rgb) / 12%);
  stroke: rgb(var(--ff-accent-rgb) / 30%);
  stroke-width: 1;
  transform-box: fill-box;
  transform-origin: center;
  transition: opacity 260ms var(--ff-ease), transform 340ms var(--ff-ease), fill 220ms var(--ff-ease), stroke 220ms var(--ff-ease);
}
.focus-figure__disc {
  fill: rgb(var(--ff-accent-rgb) / 18%);
  opacity: .9;
  filter: drop-shadow(0 0 7px rgb(var(--ff-accent-rgb) / 34%));
  transition: fill 200ms var(--ff-ease), opacity 220ms var(--ff-ease), filter 220ms var(--ff-ease);
}
.focus-figure__ring {
  fill: none;
  stroke: rgb(var(--ff-accent-rgb) / 72%);
  stroke-width: 1.2;
  opacity: .85;
  transition: opacity 240ms var(--ff-ease), stroke 200ms var(--ff-ease), stroke-width 200ms var(--ff-ease);
}
.focus-figure__pulse {
  fill: none;
  stroke: rgb(var(--ff-accent-rgb) / 52%);
  stroke-width: 1;
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  pointer-events: none;
}
.focus-figure__crown {
  fill: none;
  stroke: var(--ff-peak);
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0;
  transition: opacity 160ms ease;
}

/* Logo 层：只负责颜色 / 透明度；品牌身份由难度决定，颜色由方向决定 */
.focus-figure__logo { color: var(--ff-stroke); transition: color 150ms ease, opacity 150ms ease; }
.focus-figure__hit {
  transform-box: view-box;
  transform-origin: 96px 64px;
  pointer-events: none;
}

/* 待机 / 结束 / 暂停 */
.focus-figure.is-idle .focus-figure__halo { opacity: .96; }
.focus-figure.is-idle .focus-figure__disc { opacity: 1; }
.focus-figure.is-finished .focus-figure__halo { opacity: .68; transform: scale(1.02); }
.focus-figure.is-finished .focus-figure__disc { opacity: .78; filter: drop-shadow(0 0 6px rgb(var(--ff-accent-rgb) / 35%)); }
.focus-figure.is-finished .focus-figure__pulse { animation: none; opacity: 0; }
.focus-figure.is-finished .focus-figure__logo { opacity: .82; }
.focus-figure.is-paused .focus-figure__halo { opacity: .35; transform: scale(.95); }
.focus-figure.is-paused .focus-figure__disc { opacity: .34; filter: none; }
.focus-figure.is-paused .focus-figure__ring { opacity: .42; }
.focus-figure.is-paused .focus-figure__pulse { animation: none; opacity: 0; }
.focus-figure.is-paused .focus-figure__feedback { opacity: 0; }
.focus-figure.is-paused .focus-figure__logo { opacity: .86; }

/* 运行态：方向语义色 */
.focus-figure.is-running .focus-figure__halo { opacity: .42; transform: scale(.94); }
.focus-figure.is-running .focus-figure__disc { opacity: .32; filter: none; }
.focus-figure.is-running .focus-figure__ring { opacity: .5; }
.focus-figure.is-running .focus-figure__pulse { animation: none; opacity: 0; }
.focus-figure.is-running.is-lift .focus-figure__halo {
  opacity: .7;
  transform: scale(.98);
  fill: rgb(var(--ff-lift-rgb) / 12%);
  stroke: rgb(var(--ff-lift-rgb) / 34%);
}
.focus-figure.is-running.is-open .focus-figure__halo {
  opacity: .5;
  transform: scale(1.03);
  fill: rgb(var(--ff-open-rgb) / 10%);
  stroke: rgb(var(--ff-open-rgb) / 30%);
}
.focus-figure.is-paused.is-lift .focus-figure__halo {
  fill: rgb(var(--ff-lift-rgb) / 12%);
  stroke: rgb(var(--ff-lift-rgb) / 34%);
}
.focus-figure.is-paused.is-open .focus-figure__halo {
  fill: rgb(var(--ff-open-rgb) / 10%);
  stroke: rgb(var(--ff-open-rgb) / 30%);
}
.focus-figure.is-running.is-lift .focus-figure__disc, .focus-figure.is-paused.is-lift .focus-figure__disc {
  fill: var(--ff-lift-ink);
}
.focus-figure.is-running.is-open .focus-figure__disc, .focus-figure.is-paused.is-open .focus-figure__disc {
  fill: var(--ff-open-ink);
}
.focus-figure.is-running.is-lift .focus-figure__disc {
  opacity: .94;
  filter: drop-shadow(0 0 8px rgb(var(--ff-lift-rgb) / 46%));
}
.focus-figure.is-running.is-open .focus-figure__disc {
  opacity: .88;
  filter: drop-shadow(0 0 6px rgb(var(--ff-open-rgb) / 28%));
}
.focus-figure.is-running.is-lift .focus-figure__ring { stroke: var(--ff-lift); opacity: .92; }
.focus-figure.is-running.is-open .focus-figure__ring { stroke: var(--ff-open); opacity: .88; }
.focus-figure.is-paused.is-lift .focus-figure__ring { stroke: var(--ff-lift); }
.focus-figure.is-paused.is-open .focus-figure__ring { stroke: var(--ff-open); }
.focus-figure.is-running.is-lift .focus-figure__logo, .focus-figure.is-paused.is-lift .focus-figure__logo { color: var(--ff-lift); }
.focus-figure.is-running.is-open .focus-figure__logo, .focus-figure.is-paused.is-open .focus-figure__logo { color: var(--ff-open); }

/* 保持态：呼吸环是独立元素，只由 animation 控制自己的 transform */
.focus-figure.is-running.is-lift.is-holding .focus-figure__pulse {
  opacity: .5;
  stroke: var(--ff-lift);
  animation: focus-figure-pulse 520ms var(--ff-ease) infinite;
}
.focus-figure.is-running.is-open.is-holding .focus-figure__pulse {
  opacity: .42;
  stroke: var(--ff-open);
  animation: focus-figure-open-breathe 760ms var(--ff-ease) infinite;
}

/* 动作类型：只改变能量环 / 皇冠，不改变品牌身份 */
.focus-figure.is-running.is-action-hold-lift .focus-figure__ring,
.focus-figure.is-running.is-action-hold-open .focus-figure__ring { stroke-width: 1.8; }
.focus-figure.is-running.is-action-stairs-up .focus-figure__halo,
.focus-figure.is-running.is-action-stairs-down .focus-figure__halo { stroke-dasharray: 4 3; }
.focus-figure.is-running.is-action-stairs-up .focus-figure__ring { stroke: var(--ff-lift); }
.focus-figure.is-running.is-action-stairs-down .focus-figure__ring { stroke: var(--ff-open); }
.focus-figure.is-running.is-action-peak-lift .focus-figure__disc {
  fill: var(--ff-peak-ink);
  filter: drop-shadow(0 0 9px rgb(var(--ff-peak-rgb) / 58%));
}
.focus-figure.is-running.is-action-peak-lift .focus-figure__ring { stroke: var(--ff-peak); stroke-width: 2; }
.focus-figure.is-running.is-action-peak-lift .focus-figure__crown { opacity: 1; }

/* 老板态：降低存在感，不改变品牌和位置 */
.focus-figure.is-boss.is-running .focus-figure__halo { opacity: .34; transform: scale(.94); }
.focus-figure.is-boss.is-running .focus-figure__disc { opacity: .55; filter: none; }
.focus-figure.is-boss.is-running.is-holding .focus-figure__pulse { animation-duration: 1.2s; opacity: .22; }
.focus-figure.is-boss .focus-figure__feedback { opacity: .48; }

/* 命中弹跳层：独立元素，key 重挂载也只会重启动这里 */
.focus-figure.has-fx.is-fx-quick-lift .focus-figure__hit { animation: focus-figure-hit-quick-lift 220ms var(--ff-ease) both; }
.focus-figure.has-fx.is-fx-flutter .focus-figure__hit { animation: focus-figure-hit-flutter 140ms var(--ff-ease) both; }
.focus-figure.has-fx.is-fx-quick-open .focus-figure__hit { animation: focus-figure-hit-quick-open 240ms var(--ff-ease) both; }
.focus-figure.has-fx.is-fx-hold-lift .focus-figure__hit,
.focus-figure.has-fx.is-fx-stairs-up .focus-figure__hit,
.focus-figure.has-fx.is-fx-peak-lift .focus-figure__hit { animation: focus-figure-hit-hold-head 200ms var(--ff-ease) both; }
.focus-figure.has-fx.is-fx-hold-open .focus-figure__hit { animation: focus-figure-hit-open-hold-head 240ms var(--ff-ease) both; }

/* 命中反馈层：所有粒子 / 环只操作自己的 opacity / transform */
.focus-figure__feedback { pointer-events: none; }
.focus-figure__fx-ring { fill: none; stroke-width: 1.8; opacity: 0; transform-box: fill-box; transform-origin: center; }
.focus-figure__fx-lift, .focus-figure__fx-open, .focus-figure__fx-steps { opacity: 0; }
.focus-figure__fx-lift path { fill: none; stroke: var(--ff-lift); stroke-width: 1.6; stroke-linecap: round; opacity: 0; transform-box: fill-box; transform-origin: center; }
.focus-figure__fx-open circle { fill: none; stroke: var(--ff-open); stroke-width: 1.7; opacity: 0; transform-box: fill-box; transform-origin: center; }
.focus-figure__fx-open path { fill: none; stroke: var(--ff-open); stroke-width: 1.6; stroke-linecap: round; opacity: 0; }
.focus-figure__fx-steps rect { fill: var(--ff-lift); opacity: 0; transform-box: fill-box; transform-origin: center; }
.focus-figure__feedback.is-stairs-down .focus-figure__fx-steps rect { fill: var(--ff-open); }

/* 短提 Don：实心暖点 + 上方火星 */
.focus-figure__feedback.is-quick-lift.is-fx-perfect .focus-figure__fx-ring--inner,
.focus-figure__feedback.is-quick-lift.is-fx-good .focus-figure__fx-ring--inner { stroke: var(--ff-lift); opacity: 1; animation: focus-figure-fx-pop-lift 190ms var(--ff-ease) both; }
.focus-figure.has-fx.is-fx-quick-lift .focus-figure__fx-lift { opacity: 1; }
.focus-figure.has-fx.is-fx-quick-lift .focus-figure__fx-lift path { animation: focus-figure-fx-spark-up 190ms var(--ff-ease) both; }
/* 连拍 Flutter：小一号连击弹点 */
.focus-figure__feedback.is-flutter.is-fx-perfect .focus-figure__fx-ring--inner,
.focus-figure__feedback.is-flutter.is-fx-good .focus-figure__fx-ring--inner { stroke: var(--ff-lift); opacity: 1; animation: focus-figure-fx-flutter 135ms var(--ff-ease) both; }
/* 短张 Katsu：空心冷环 + 向外花瓣 */
.focus-figure__feedback.is-quick-open.is-fx-perfect .focus-figure__fx-open,
.focus-figure__feedback.is-quick-open.is-fx-good .focus-figure__fx-open { opacity: 1; }
.focus-figure__feedback.is-quick-open.is-fx-perfect .focus-figure__fx-open circle,
.focus-figure__feedback.is-quick-open.is-fx-good .focus-figure__fx-open circle { opacity: 1; animation: focus-figure-fx-open-ring 240ms var(--ff-ease) both; }
.focus-figure__feedback.is-quick-open.is-fx-perfect .focus-figure__fx-open path,
.focus-figure__feedback.is-quick-open.is-fx-good .focus-figure__fx-open path { opacity: 1; animation: focus-figure-fx-open-petal 220ms var(--ff-ease) both; }
/* 长提 / 长张：按下时头拍，之后交给 holding 呼吸环 */
.focus-figure.has-fx.is-fx-hold-lift .focus-figure__fx-lift,
.focus-figure.has-fx.is-fx-stairs-up .focus-figure__fx-lift { opacity: 1; }
.focus-figure.has-fx.is-fx-hold-lift .focus-figure__fx-lift path { animation: focus-figure-fx-spark-up 340ms var(--ff-ease) infinite; }
.focus-figure__feedback.is-hold-open.is-fx-hold .focus-figure__fx-open,
.focus-figure__feedback.is-stairs-down.is-fx-hold .focus-figure__fx-open { opacity: 1; }
.focus-figure__feedback.is-hold-open.is-fx-hold .focus-figure__fx-open circle,
.focus-figure__feedback.is-stairs-down.is-fx-hold .focus-figure__fx-open circle { opacity: 1; animation: focus-figure-fx-open-breathe 760ms var(--ff-ease) infinite; }
.focus-figure__feedback.is-hold-open.is-fx-hold .focus-figure__fx-open path { opacity: 1; animation: focus-figure-fx-open-petal 300ms var(--ff-ease) both; }
/* 阶梯提 / 阶梯张：三格逐级点亮 */
.focus-figure__feedback.is-stairs-up .focus-figure__fx-steps,
.focus-figure__feedback.is-stairs-down .focus-figure__fx-steps { opacity: 1; }
.focus-figure__feedback.is-stairs-up .focus-figure__fx-steps rect,
.focus-figure__feedback.is-stairs-down .focus-figure__fx-steps rect { animation: focus-figure-fx-step 520ms var(--ff-ease) both; }
.focus-figure__feedback.is-stairs-up .focus-figure__fx-steps rect:nth-child(2) { animation-delay: 80ms; }
.focus-figure__feedback.is-stairs-up .focus-figure__fx-steps rect:nth-child(3) { animation-delay: 160ms; }
.focus-figure__feedback.is-stairs-down .focus-figure__fx-steps rect:nth-child(1) { animation-delay: 160ms; }
.focus-figure__feedback.is-stairs-down .focus-figure__fx-steps rect:nth-child(2) { animation-delay: 80ms; }
/* 强提 / 顶峰：双环 + 金色大爆发 */
.focus-figure__feedback.is-peak-lift.is-fx-perfect .focus-figure__fx-ring--inner,
.focus-figure__feedback.is-peak-lift.is-fx-good .focus-figure__fx-ring--inner,
.focus-figure__feedback.is-peak-lift.is-fx-hold .focus-figure__fx-ring--inner { stroke: var(--ff-peak); opacity: 1; animation: focus-figure-fx-peak-inner 260ms var(--ff-ease) both; }
.focus-figure__feedback.is-peak-lift.is-fx-perfect .focus-figure__fx-ring--outer,
.focus-figure__feedback.is-peak-lift.is-fx-good .focus-figure__fx-ring--outer,
.focus-figure__feedback.is-peak-lift.is-fx-hold .focus-figure__fx-ring--outer { stroke: var(--ff-peak); opacity: 1; animation: focus-figure-fx-peak-outer 430ms 60ms var(--ff-ease) both; }
.focus-figure.has-fx.is-fx-peak-lift .focus-figure__fx-lift { opacity: 1; }
.focus-figure.has-fx.is-fx-peak-lift .focus-figure__fx-lift path { animation: focus-figure-fx-spark-up 420ms var(--ff-ease) both; }
/* 漏拍：不闪大特效，只让核心短暂发灰 */
.focus-figure.has-fx.is-fx-miss .focus-figure__disc { opacity: .35; filter: none; }

/* 关键帧：只定义各元素自己的相对运动，不再带位置变量 */
@keyframes focus-figure-pulse {
  0% { opacity: .58; transform: scale(.72); }
  70%, 100% { opacity: 0; transform: scale(1.65); }
}
@keyframes focus-figure-open-breathe {
  0% { opacity: .12; transform: scale(.9); }
  65%, 100% { opacity: 0; transform: scale(1.85); }
}
@keyframes focus-figure-typing {
  from { transform: translateY(0); }
  to { transform: translateY(.8px); }
}
@keyframes focus-figure-hit-quick-lift {
  0% { transform: translateY(1.5px) scale(.86); }
  45% { transform: translateY(-3.6px) scale(1.16); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes focus-figure-hit-flutter {
  0% { transform: translateY(1px) scale(.92); }
  45% { transform: translateY(-2.2px) scale(1.08); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes focus-figure-hit-quick-open {
  0% { transform: translateY(-1px) scale(.94); }
  45% { transform: translateY(2.2px) scale(1.1); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes focus-figure-hit-hold-head {
  0% { transform: scale(.9); }
  50% { transform: scale(1.1); }
  100% { transform: scale(1); }
}
@keyframes focus-figure-hit-open-hold-head {
  0% { transform: translateY(-1px) scale(.95); }
  50% { transform: translateY(1px) scale(1.08); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes focus-figure-fx-pop-lift {
  0% { opacity: 1; transform: scale(.55); }
  100% { opacity: 0; transform: scale(1.7); }
}
@keyframes focus-figure-fx-flutter {
  0% { opacity: .95; transform: scale(.6); }
  100% { opacity: 0; transform: scale(1.35); }
}
@keyframes focus-figure-fx-open-ring {
  0% { opacity: 1; transform: scale(.7); }
  100% { opacity: 0; transform: scale(1.9); }
}
@keyframes focus-figure-fx-open-petal {
  0% { opacity: 1; transform: translate(0, 0); }
  100% { opacity: 0; transform: translate(0, 2px); }
}
@keyframes focus-figure-fx-open-breathe {
  0% { opacity: .7; transform: scale(.85); }
  100% { opacity: 0; transform: scale(1.75); }
}
@keyframes focus-figure-fx-spark-up {
  0% { opacity: 1; transform: translateY(2px) scale(.9); }
  100% { opacity: 0; transform: translateY(-7px) scale(1.1); }
}
@keyframes focus-figure-fx-step {
  0% { opacity: 0; transform: scaleX(.5); }
  25% { opacity: 1; transform: scaleX(1); }
  100% { opacity: .2; transform: scaleX(1); }
}
@keyframes focus-figure-fx-peak-inner {
  0% { opacity: 1; transform: scale(.65); }
  100% { opacity: 0; transform: scale(1.9); }
}
@keyframes focus-figure-fx-peak-outer {
  0% { opacity: 1; transform: scale(.85); }
  100% { opacity: 0; transform: scale(2.35); }
}

/* 减少动效：位置由 CSS 变量直达目标；粒子与命中动画关闭 */
@media (prefers-reduced-motion: reduce) {
  .focus-figure *,
  .focus-figure *::before,
  .focus-figure *::after { animation: none !important; transition: none !important; }
  .focus-figure__feedback { display: none !important; }
}
`
