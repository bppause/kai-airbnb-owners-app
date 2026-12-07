// Unit inventory — styles for both screens (the owner's panel inside the
// app and the cleaning service's standalone page). Everything is scoped
// under .uinv so it neither depends on nor leaks into the app's global
// CSS; the standalone page has no app shell around it to borrow from.
//
// Sized for a phone first: the cleaning service counts on one, and the
// owner often checks on one. The rules that follow from that:
//   - anything tapped is at least 44px tall;
//   - every text box is 16px, because iOS Safari zooms the page when a
//     smaller one takes focus;
//   - the header, the area being scrolled through and the save bar stay
//     pinned, so a 250-item list never strands you;
//   - below 640px an item folds its note and actions away until needed.
// The app's global stylesheet sizes every h2 with !important, so the
// heading size here has to say it too.
// --uinv-top is where pinned things stop (under the panel's header);
// --uinv-filter is the height of the pinned search bar, which the area
// headers pin beneath; --uinv-gutter is the side padding that bar has to
// reach across; --uinv-bg is the surface they all sit on.

export const UINV_CSS = `
.uinv{font-family:'DM Sans',system-ui,-apple-system,'Segoe UI',sans-serif;color:#17313a;font-size:15px;line-height:1.4;-webkit-text-size-adjust:100%;--uinv-bg:#fff;--uinv-top:0px;--uinv-filter:60px;--uinv-gutter:20px}
.uinv *{box-sizing:border-box}
.uinv button,.uinv select{font-family:inherit;touch-action:manipulation}
.uinv-overlay{position:fixed;inset:0;z-index:1000002;background:rgba(3,10,18,.72);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.uinv-panel{background:#fff;border-radius:18px;width:100%;max-width:980px;padding:0 20px 20px;box-shadow:0 22px 70px rgba(20,32,26,.3);position:relative;margin:auto 0;--uinv-top:60px}
.uinv-head{position:sticky;top:0;z-index:6;height:60px;margin:0 -20px 12px;padding:0 10px 0 20px;display:flex;align-items:center;gap:10px;background:#fff;border-bottom:1px solid #e6eeeb;border-radius:18px 18px 0 0}
.uinv-head h1{flex:1;min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.uinv-page{min-height:100vh;background:#f7f3e9;padding:14px 12px 120px;--uinv-bg:#f7f3e9;--uinv-gutter:12px}
.uinv-page-inner{max-width:760px;margin:0 auto}
.uinv h1{font-family:'Playfair Display',Georgia,serif;font-size:1.3rem;line-height:1.2;margin:0 0 2px;color:#203f2b}
.uinv h2{font-size:1.05rem!important;line-height:1.3!important;margin:0;color:#203f2b}
.uinv-sub{color:#235f72;font-size:.86rem;margin:0 0 12px}
.uinv-x{flex:none;border:0;background:#eef3f1;color:#33545d;width:44px;height:44px;border-radius:12px;cursor:pointer;font-size:1.05rem}
.uinv-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.uinv-btn{border:1px solid rgba(47,79,58,.24);background:#fff;color:#17313a;border-radius:12px;padding:9px 14px;font-weight:700;cursor:pointer;min-height:44px;font-size:.9rem}
.uinv-btn:disabled{opacity:.5;cursor:not-allowed}
.uinv-btn-p{background:linear-gradient(135deg,#0b7f4f,#0b7f8c);color:#fff;border-color:transparent}
.uinv-btn-warn{color:#8a5a00;border-color:#e2c27a;background:#fff8e6}
.uinv-btn-danger{color:#9d1f16;border-color:#f0b9b3;background:#fff5f3}
.uinv-btn-sm{padding:6px 12px;min-height:36px;font-size:.82rem}
.uinv-tabs{display:flex;gap:6px;margin:0 0 14px;flex-wrap:wrap}
.uinv-tab{border:1px solid rgba(47,79,58,.2);background:#fff;border-radius:999px;padding:7px 18px;min-height:40px;font-weight:700;font-size:.9rem;cursor:pointer;color:#17313a}
.uinv-tab-on{background:linear-gradient(135deg,#0b7f4f,#0b7f8c);color:#fff;border-color:transparent}
.uinv-tab{display:inline-flex;align-items:center;gap:6px}
.uinv-tab-n{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#fff4d6;color:#7a5200;font-size:.78rem}
.uinv-tab-on .uinv-tab-n{background:rgba(255,255,255,.22);color:#fff}
.uinv-owner-tabs .uinv-tab{white-space:nowrap;padding:7px 12px}
.uinv-box{border:1px solid rgba(47,79,58,.18);border-radius:14px;padding:12px 14px;background:#f8fbfa;margin-bottom:12px;scroll-margin-top:calc(var(--uinv-top) + 10px)}
.uinv-help{font-size:.8rem;color:#48656d;margin:4px 0 8px}
.uinv-link{flex:1 1 220px;min-width:0;border:1px solid rgba(47,79,58,.24);border-radius:10px;padding:8px 10px;min-height:44px;background:#fff;font-size:16px;color:#17313a;width:100%}
.uinv-msg{border-radius:10px;padding:8px 12px;font-size:.86rem;margin-bottom:10px}
.uinv-msg-err{background:#fff0ee;color:#9d1f16;border:1px solid #f0b9b3}
.uinv-msg-ok{background:#eaf8f0;color:#0b5f3a;border:1px solid #b7e2c8}
.uinv-toast{position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:1000004;display:flex;justify-content:center;pointer-events:none}
.uinv-toast-raised{bottom:calc(88px + env(safe-area-inset-bottom))}
.uinv-toast .uinv-msg{pointer-events:auto;margin:0;max-width:520px;width:100%;display:flex;align-items:center;gap:8px;padding:10px 6px 10px 14px;font-size:.92rem;font-weight:600;box-shadow:0 10px 30px rgba(20,32,26,.25)}
.uinv-toast .uinv-msg span{flex:1}
.uinv-toast-x{flex:none;width:44px;height:44px;border:0;background:transparent;color:inherit;font-size:1rem;cursor:pointer;border-radius:10px}
.uinv-listbar{margin:12px 0 0;justify-content:flex-end}
.uinv-group{margin:0}
.uinv-filterbar{position:sticky;top:var(--uinv-top);z-index:4;height:var(--uinv-filter);display:flex;gap:8px;align-items:center;background:var(--uinv-bg);margin:0 calc(-1 * var(--uinv-gutter));padding:0 var(--uinv-gutter)}
.uinv-filterbar .uinv-input{flex:1;min-width:0}
.uinv-chip{flex:none;min-width:56px;min-height:44px;padding:0 12px;border-radius:999px;border:1px solid #e2b93b;background:#fff;color:#7a5200;font-weight:700;font-size:.9rem;cursor:pointer;white-space:nowrap}
.uinv-chip-on{background:#203f2b;color:#fff;border-color:transparent}
.uinv-area-h{margin:10px 0 6px;position:sticky;top:calc(var(--uinv-top) + var(--uinv-filter));z-index:3;background:var(--uinv-bg)}
.uinv-area{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:6px 2px;border:0;border-bottom:2px solid #d9e6e1;border-radius:0;box-shadow:none;background:transparent;color:#203f2b;font-size:1rem;font-weight:700;text-align:left;cursor:pointer}
.uinv-area-caret{flex:none;width:14px}
.uinv-area-text{flex:1;min-width:0;display:flex;flex-direction:column}
.uinv-area-name{overflow-wrap:anywhere}
.uinv-area-other{font-size:.8rem;font-weight:400;color:#5d7a82}
.uinv-area-count{flex:none;min-width:30px;text-align:center;border-radius:999px;padding:2px 8px;background:#eef3f1;color:#33545d;font-size:.8rem;font-weight:700}
.uinv-item{border:1px solid rgba(47,79,58,.14);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:#fff;display:grid;gap:8px}
.uinv-item-miss{border-color:#e39a92;border-left:6px solid #c0392b;background:#fff3f1}
.uinv-item-extra{border-color:#9dbfe6;border-left:6px solid #1c6fc4;background:#f0f6ff}
.uinv-item-miss .uinv-num{border:2px solid #c0392b;color:#9d1f16;background:#fff}
.uinv-item-extra .uinv-num{border:2px solid #1c6fc4;color:#1c4f8a;background:#fff}
.uinv-item-dirty{box-shadow:0 0 0 2px rgba(11,127,140,.35)}
.uinv-item-flash{animation:uinv-flash 1.6s ease-out}
.uinv-tr{display:block;margin-top:4px;font-size:13px;font-weight:600;text-transform:none;letter-spacing:0;color:#0b7f8c}
.uinv-tr-failed{color:#b42318}
.uinv-tr-ro{color:#48656d;font-weight:500}
.uinv-note-tr{margin-top:4px;padding:6px 10px;border-radius:8px;background:#eef6f9;color:#1d3a2b;font-size:.92rem;line-height:1.4}
.uinv-kept{padding:6px 10px;border-radius:8px;background:#fff4e5;color:#7a4b00;font-weight:700;font-size:.9rem}
.uinv-evidence{display:grid;gap:6px}
.uinv-evidence a.uinv-btn{text-decoration:none;display:inline-flex;align-items:center}
.uinv-storage{padding:8px 10px;border-radius:8px;background:#eef6f9}
.uinv-storage-full{background:#fff4e5;color:#7a4b00}
.uinv-note-tr-label{color:#48656d;font-size:.82rem;font-weight:700}
.uinv input.uinv-ro{background:#eef2f1;color:#33545d;border-style:dashed;cursor:default}
@keyframes uinv-flash{0%,30%{box-shadow:0 0 0 3px #0b7f8c;background:#e6f6f7}100%{box-shadow:0 0 0 0 rgba(11,127,140,0)}}
/* Step by step (the cleaning service's page, one step at a time). */
.uinv-steps-top{scroll-margin-top:calc(var(--uinv-top) + 6px)}
.uinv-steps{margin:0 0 12px}
.uinv-steps-now{font-size:.9rem;color:#235f72;margin:0 0 6px}
.uinv-steps-now strong{color:#203f2b}
.uinv-steps-chips{display:flex;gap:6px;overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:2px;scrollbar-width:none}
.uinv-steps-chips::-webkit-scrollbar{display:none}
.uinv-step-chip{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 12px;border-radius:999px;border:1px solid #e2b93b;background:#fff;color:#7a5200;font-weight:700;font-size:.85rem;cursor:pointer;white-space:nowrap}
.uinv-step-num{font-weight:800;margin-right:-2px}
.uinv-step-done{border-color:#86c5a0;background:#eef8f2;color:#0b5f3a}
.uinv-step-on{background:#203f2b;border-color:#203f2b;color:#fff}
.uinv-step-mark{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#fff4d6;color:#7a5200;font-size:.78rem}
.uinv-step-done .uinv-step-mark{background:#d6efe0;color:#0b5f3a}
.uinv-step-on .uinv-step-mark{background:rgba(255,255,255,.2);color:#fff}
.uinv-step-end{margin-top:16px;display:grid;gap:12px}
.uinv-step-foot{display:grid;gap:8px}
.uinv-step-foot .uinv-row{justify-content:space-between}
.uinv-step-next{flex:1 1 auto;max-width:420px;margin-left:auto}
.uinv-moremenu{border:1px dashed rgba(47,79,58,.3);border-radius:12px;background:#fff}
.uinv-moremenu>summary{min-height:44px;display:flex;align-items:center;padding:0 14px;font-weight:700;color:#235f72;cursor:pointer;list-style:none}
.uinv-moremenu>summary::-webkit-details-marker{display:none}
.uinv-moremenu-list{display:grid;gap:8px;padding:0 10px 10px}
.uinv-moremenu-list .uinv-btn{text-align:left}
.uinv-layout-switch{margin:0 0 10px}
.uinv-apt-check{background:#f3faf6;border-color:#86c5a0}
.uinv-apt-check .uinv-help{margin:6px 0 10px}
.uinv-apt-btn{width:100%;min-height:52px;font-size:1rem}
.uinv-apt-done{margin:6px 0 8px;font-weight:700;color:#0b5f3a}
.uinv-apt-issues{margin:0 0 10px;padding:8px 10px;border-radius:10px;background:#fff4f2;border:1px solid #f0b8ae;font-size:.9rem}
.uinv-apt-issues ul{margin:4px 0 0;padding-left:18px}
.uinv-apt-list-title{margin:4px 0 8px}
.uinv-step-left{margin:8px 0 0;padding:8px 10px;border-radius:12px;background:#fff8e6;border:1px solid #e9c46a;font-size:.88rem}
.uinv-step-left strong{display:block;color:#7a5200;margin-bottom:6px}
.uinv-step-left-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.uinv-step-left-chip{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.uinv-step-left-done{background:#eef8f2;border-color:#86c5a0;color:#0b5f3a;font-weight:700}
.uinv-split-title{margin:14px 0 4px;font-size:.95rem;color:#203f2b}
.uinv-split-help{margin:0 0 6px}
.uinv-ack-two{display:flex;flex-wrap:wrap;gap:8px}
.uinv-ack-two .uinv-btn{flex:1 1 140px}
.uinv-area-seen{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:#e6f4ec;color:#0b5f3a;font-size:.8rem;font-weight:700;white-space:nowrap}
.uinv-apt-open-first{margin:0 0 8px;font-weight:700;color:#7a5200}
.uinv-last-by{display:block;font-size:.8rem;color:#5b6f74;margin-top:2px}
.uinv-step-line{display:flex;align-items:center;gap:8px;margin:8px 0 0;font-size:.92rem;color:#17313a}
.uinv-step-line>span{flex:1;min-width:0}
.uinv-help-tip.uinv-step-help{position:static;flex:none}
.uinv-hello-line{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px;font-weight:700;color:#203f2b}
.uinv-hello-line>span{min-width:0}
@media (prefers-reduced-motion:reduce){.uinv-item-flash{animation:none;box-shadow:0 0 0 3px #0b7f8c}}
.uinv-name{font-weight:700;overflow-wrap:anywhere}
.uinv-other{font-size:.8rem;color:#5d7a82;overflow-wrap:anywhere}
.uinv-onote{font-size:.8rem;color:#48656d;font-style:italic;overflow-wrap:anywhere}
.uinv-onote-other{font-style:normal;color:#6b8790}
.uinv-meta{font-size:.76rem;color:#6b8790}
.uinv-body{display:flex;gap:10px 14px;align-items:flex-end;flex-wrap:wrap}
.uinv-fields{display:flex;gap:10px;align-items:flex-end}
.uinv-extra{flex:1 1 280px;min-width:0;display:grid;gap:8px}
.uinv-more{display:none}
.uinv-field{display:grid;gap:3px;font-size:.72rem;font-weight:700;color:#33545d;text-transform:uppercase;letter-spacing:.03em}
.uinv-field input,.uinv-field textarea,.uinv-input{border:1px solid rgba(47,79,58,.28);border-radius:10px;padding:8px 10px;min-height:44px;font:inherit;font-size:16px;color:#102f3a;background:#fff;text-transform:none;letter-spacing:0;font-weight:400;width:100%}
.uinv-num{width:68px!important;padding-left:2px!important;padding-right:2px!important;text-align:center;font-weight:700!important;font-size:17px!important}
.uinv-base{min-width:60px;min-height:44px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;color:#33545d;padding:0 6px;border-radius:10px;background:#eef3f1}
.uinv-step{display:flex;align-items:center;gap:4px}
.uinv-step button{flex:none;width:44px;height:44px;border-radius:10px;border:1px solid rgba(47,79,58,.28);background:#fff;font-size:1.3rem;font-weight:700;line-height:1;cursor:pointer;color:#17313a}
.uinv-step button:active{background:#e6f1ee}
.uinv-grow{flex:1 1 200px;min-width:0}
.uinv-badge{display:inline-block;border-radius:999px;padding:2px 10px;font-size:.74rem;font-weight:700;white-space:nowrap}
.uinv-badge-miss{background:#c0392b;color:#fff}
.uinv-badge-extra{background:#1c6fc4;color:#fff}
.uinv-badge-chg{background:#fff1cc;color:#7a4f00;border:1px solid #e2c27a}
.uinv-badge-on{background:#eaf8f0;color:#0b5f3a;border:1px solid #b7e2c8}
.uinv-badge-off{background:#eef3f1;color:#48656d;border:1px solid #cfdcd8}
.uinv-sum{display:flex;gap:8px 12px;align-items:center;justify-content:space-between;flex-wrap:wrap;border:1px solid #e2c27a;background:#fff8e6;border-radius:12px;padding:10px 12px;margin:10px 0 4px}
.uinv-sum-ok{border-color:#b7e2c8;background:#eaf8f0;color:#0b5f3a;font-weight:700}
.uinv-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.uinv-form .uinv-full{grid-column:1/-1}
.uinv-bar{position:sticky;bottom:0;z-index:5;background:#fff;border-top:1px solid #d9e6e1;padding:10px 0;margin-top:12px;display:flex;gap:8px;justify-content:flex-end}
.uinv-bar .uinv-btn{min-height:48px;font-size:1rem}
.uinv-page .uinv-bar{position:fixed;left:0;right:0;bottom:0;margin:0;padding:10px 12px calc(10px + env(safe-area-inset-bottom));justify-content:center;box-shadow:0 -8px 24px rgba(20,32,26,.12)}
.uinv-bar .uinv-btn-p{flex:1 1 auto;max-width:520px}
.uinv-hist{border-bottom:1px solid #e6eeeb;padding:8px 0;display:grid;gap:2px;overflow-wrap:anywhere}
.uinv-hist-when{font-size:.76rem;color:#6b8790}
.uinv-hist-check{border:1px solid #b7e2c8;background:#eaf8f0;border-radius:10px;padding:8px 10px;margin:6px 0}
.uinv-last{font-size:.82rem;color:#48656d;margin:8px 0 0}
.uinv-last strong{color:#0b5f3a}
.uinv-opened{color:#33545d}
.uinv-opened-open{color:#7a5200;font-weight:700}
.uinv-opened-each summary{cursor:pointer;color:#2f4f3a;font-weight:700;padding:6px 0}
.uinv-opened-each ul{margin:4px 0 0;padding-left:18px;display:grid;gap:2px}
.uinv-item-head{display:flex;gap:8px;align-items:flex-start}
.uinv-item-text{flex:1;min-width:0}
.uinv-photo-btn{position:relative;display:inline-flex;flex:none;max-width:100%}
.uinv-photo-menu{position:absolute;top:calc(100% + 6px);z-index:30;display:grid;gap:6px;padding:8px;background:#fff;border:1px solid rgba(47,79,58,.2);border-radius:12px;box-shadow:0 10px 30px rgba(20,32,26,.18);min-width:230px}
.uinv-photo-menu-left{left:0}
.uinv-photo-menu-right{right:0}
.uinv-photo-menu .uinv-btn{min-height:48px;white-space:nowrap;justify-content:flex-start;text-align:left}
.uinv-photo-quick{flex:none;min-height:44px;padding:0 10px;white-space:nowrap}
.uinv-dmg-quick{flex:none;min-height:44px;padding:0 10px;white-space:nowrap}
.uinv-star{flex:none;width:44px;height:44px;border-radius:10px;border:1px solid rgba(47,79,58,.24);background:#fff;color:#8a9aa0;font-size:1.35rem;line-height:1;cursor:pointer}
.uinv-star-on{background:#fff4d1;border-color:#e2b93b;color:#a87400}
.uinv-badge-req{background:#fff4d1;color:#7a5200;border:1px solid #e2b93b}
.uinv-switch{display:flex;gap:6px;margin:12px 0 0}
.uinv-switch button{flex:1;min-height:44px;padding:6px 10px;border-radius:999px;border:1px solid rgba(47,79,58,.24);background:#fff;color:#17313a;font-weight:700;font-size:.88rem;cursor:pointer}
.uinv-switch button.uinv-switch-on{background:#203f2b;color:#fff;border-color:transparent}
.uinv-areabar{margin:0 0 8px}
.uinv-check{display:flex;align-items:center;gap:10px;min-height:44px;font-size:.92rem;font-weight:600;color:#17313a;cursor:pointer}
.uinv-check input{flex:none;width:22px;height:22px;margin:0;accent-color:#0b7f4f}
.uinv-task{background:#eef6f9;border-color:#b9d6e0}
.uinv-intro{background:#fff8e6;border-color:#f0d89a}
.uinv-intro p{margin:6px 0;font-size:.95rem;line-height:1.45}
.uinv-head-tools{display:flex;gap:8px;align-items:center;flex:none}
.uinv-help-btn{min-height:44px;white-space:nowrap}
.uinv-help-overlay{position:fixed;inset:0;z-index:1000003;background:rgba(3,10,18,.6);display:flex;justify-content:center;align-items:flex-start;padding:16px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.uinv-help-sheet{background:#fff;border-radius:16px;width:100%;max-width:640px;padding:0 18px 18px;margin:auto 0;box-shadow:0 22px 70px rgba(20,32,26,.3)}
.uinv-help-head{position:sticky;top:0;background:#fff;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 0 10px;border-bottom:1px solid rgba(47,79,58,.12);z-index:1}
.uinv-help-head h2{margin:0;font-size:1.15rem}
.uinv-help-sec{margin-top:14px}
.uinv-has-tip{position:relative}
.uinv-has-tip > h2:first-of-type,.uinv-has-tip > .uinv-tip-row{padding-right:50px}
.uinv-help-tip{position:absolute;top:6px;right:6px;width:44px;height:44px;border-radius:999px;border:1px solid rgba(47,79,58,.3);background:#fff;color:#1d3a2b;font-weight:800;font-size:1.05rem;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}
.uinv-help-tip:hover{background:#eef3f1}
.uinv-help-tip:focus-visible{outline:3px solid #2f6f4f;outline-offset:2px}
.uinv-help-whole{width:100%;margin-top:16px;min-height:44px}
.uinv-help-link{min-height:44px;width:100%;justify-content:flex-start;text-align:left;margin:4px 0 8px}
.uinv-help-sec h3{margin:0 0 6px;font-size:1rem;color:#1d3a2b}
.uinv-help-sec ul{margin:0;padding-left:20px;display:grid;gap:6px}
.uinv-help-sec li{font-size:.95rem;line-height:1.45}
.uinv-help-done{width:100%;margin-top:18px}
@media (max-width:640px){.uinv-help-overlay{padding:0;background:#fff}.uinv-help-sheet{border-radius:0;box-shadow:none;max-width:none;min-height:100vh;min-height:100dvh;margin:0;padding:0 14px 20px}}
.uinv-task ol{margin:8px 0 0;padding-left:22px;display:grid;gap:8px}
.uinv-task li{font-size:.95rem}
.uinv-task li small{display:block;color:#48656d;font-size:.82rem}
.uinv-damages{background:#fff3f1;border-color:#e39a92}
.uinv-dmg{border-top:1px solid #f0c9c4;padding:10px 0 2px;margin-top:10px;display:grid;gap:4px}
.uinv-dmg-resolved{opacity:.7}
.uinv-dmg-where{font-size:.86rem;color:#33545d}
.uinv-thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
.uinv-thumb{position:relative;width:84px;height:84px;border-radius:10px;overflow:hidden;border:1px solid rgba(47,79,58,.24);background:#eef3f1;padding:0;cursor:pointer}
.uinv-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.uinv-thumb-x{position:absolute;top:0;right:0;width:32px;height:32px;border:0;border-radius:0 0 0 10px;background:rgba(3,10,18,.7);color:#fff;font-size:.9rem;cursor:pointer}
.uinv-lightbox{position:fixed;inset:0;z-index:1000006;background:rgba(3,10,18,.92);display:flex;align-items:center;justify-content:center;padding:12px;cursor:zoom-out}
.uinv-lightbox img{max-width:100%;max-height:100%;border-radius:8px}
.uinv-textarea{border:1px solid rgba(47,79,58,.28);border-radius:10px;padding:8px 10px;min-height:88px;font:inherit;font-size:16px;color:#102f3a;background:#fff;text-transform:none;letter-spacing:0;font-weight:400;width:100%;resize:vertical}
.uinv-report{border:1px solid rgba(47,79,58,.18);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:#fff;display:grid;gap:4px}
.uinv-report-when{font-weight:700;color:#203f2b}
.uinv-report-body{border-top:1px solid #e6eeeb;margin-top:8px;padding-top:8px;display:grid;gap:10px}
.uinv-report-row{display:grid;gap:1px;padding:6px 0;border-bottom:1px solid #eef3f1}
.uinv-report-miss{color:#9d1f16;font-weight:700}
.uinv-report-ok{color:#0b5f3a;font-weight:700}
.uinv-report-extra{color:#1c4f8a;font-weight:700}
.uinv-finish{display:grid;gap:10px}
.uinv-finish .uinv-btn{width:100%;min-height:48px;font-size:1rem}
.uinv-photos{margin-top:6px;display:grid;gap:6px;justify-items:start}
.uinv-organizer{border-color:#b9d6e0}
.uinv-org-area{border-top:1px solid rgba(47,79,58,.12);padding:10px 0;display:grid;gap:8px}
.uinv-org-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.uinv-org-name{display:grid;min-width:0}
.uinv-org-items{display:grid;gap:4px;max-height:320px;overflow-y:auto;border:1px solid rgba(47,79,58,.14);border-radius:10px;padding:6px 10px;background:#fff}
.uinv-org-item{min-height:44px;align-items:center}
.uinv-photos-primary{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.uinv-primary{flex:none;width:96px;height:96px;padding:0;border:1px solid rgba(47,79,58,.2);border-radius:12px;overflow:hidden;background:#eef3f1;cursor:zoom-in;display:flex;align-items:center;justify-content:center;font-size:1.6rem;color:#8a9aa0}
.uinv-primary img{width:100%;height:100%;object-fit:cover;display:block}
.uinv-primary:disabled{cursor:default}
.uinv-primary-still{cursor:default}
.uinv-primary-sm{width:52px;height:52px;border-radius:9px;font-size:1.2rem}
/* inside a .uinv-field (whose label text is small capitals): normal text */
.uinv-dmg-hits,.uinv-dmg-picked,.uinv-dmg-suggest,.uinv-damages .uinv-field .uinv-help,.uinv-damages .uinv-field .uinv-msg{text-transform:none;letter-spacing:0;font-size:.95rem;font-weight:400;color:#102f3a}
.uinv-dmg-hits{display:grid;gap:6px;margin-top:6px}
.uinv-dmg-hit{display:flex;align-items:center;gap:10px;width:100%;min-height:60px;padding:4px 8px 4px 4px;text-align:left;background:#fff;border:1px solid rgba(47,79,58,.25);border-radius:12px;font:inherit;color:inherit;cursor:pointer}
.uinv-dmg-hit:hover,.uinv-dmg-hit:focus-visible{border-color:#2f4f3a;background:#f4f8f5}
.uinv-dmg-hit-text{display:grid;gap:2px;min-width:0;flex:1 1 auto;overflow-wrap:anywhere}
.uinv-dmg-picked{display:flex;align-items:center;gap:10px;padding:4px 6px 4px 4px;background:#fff;border:2px solid #2f4f3a;border-radius:12px}
.uinv-dmg-picked .uinv-btn{flex:none}
.uinv-dmg-suggest{display:grid;gap:6px;margin-top:8px;padding:10px;border-radius:12px;background:#fff;border:1px dashed rgba(47,79,58,.4)}
.uinv-dmg-suggest-ok{border-style:solid;border-color:#2f4f3a;color:#2f4f3a;font-weight:600}
.uinv-proof{margin-top:8px;padding:8px 10px;border-radius:10px;border:1px dashed #e2b93b;background:#fffaf0;display:grid;gap:6px;justify-items:start}
.uinv-proof-ok{border:1px solid #b7e2c8;background:#f1f8f4}
.uinv-proof-opt{border:1px dashed rgba(47,79,58,.28);background:#fbfcfb}
.uinv-proof-opt .uinv-proof-state{color:#48656d;font-weight:600}
.uinv-video{background:#eef6f9;border-color:#9cc8d6;scroll-margin-top:calc(var(--uinv-top) + var(--uinv-filter) + 10px)}
.uinv-video-done{display:grid;gap:6px;padding:8px 10px;border-radius:10px;background:#eaf8f0;border:1px solid #b7e2c8;color:#0b5f3a;font-weight:700;margin-bottom:8px}
.uinv-rec{display:grid;gap:8px}
.uinv-rec-main{flex:1 1 180px;min-height:48px;font-size:1rem}
.uinv-rec-view{width:100%;max-height:60vh;border-radius:12px;background:#000;display:block}
.uinv-rec-timer{font-weight:800;color:#c0392b;font-size:1.05rem}
.uinv-upload{position:relative;height:44px;border-radius:12px;background:#e6eeeb;overflow:hidden;display:flex;align-items:center;justify-content:center}
.uinv-upload-bar{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(135deg,#0b7f4f,#0b7f8c);transition:width .2s}
.uinv-upload span{position:relative;font-weight:700;color:#102f3a;mix-blend-mode:normal}
.uinv-proof-state{font-size:.85rem;font-weight:700;color:#7a5200}
.uinv-proof-ok .uinv-proof-state{color:#0b5f3a}
.uinv-progress{margin:8px 0 0;font-weight:700;color:#7a5200}
.uinv-progress-done{color:#0b5f3a}
.uinv-ack{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}
.uinv-ack-btn{flex:1 1 220px;min-height:44px}
.uinv-ack-ok,.uinv-ack-issue{padding:6px 10px;border-radius:10px;font-weight:700;justify-content:space-between}
.uinv-ack-ok{background:#e6f4ec;color:#0b5f3a}
.uinv-ack-issue{background:#fff4e5;color:#7a5200}
.uinv-ack-ok span,.uinv-ack-issue span{flex:1 1 180px}
.uinv-missing{display:grid;gap:8px;margin:0 0 10px;padding:10px;border-radius:12px;background:#fffaf0;border:1px solid #e2b93b}
.uinv-missing strong{color:#7a5200}
.uinv-missing .uinv-btn{min-height:44px;justify-self:start}
.uinv-missing-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.uinv-missing-row span{flex:1 1 180px;font-weight:700;color:#7a5200}
.uinv-video-alert{background:#fff4e5;border:2px solid #e2a53b}
.uinv-video-alert h2{margin:0 0 4px}
.uinv-history .uinv-tabs{margin:10px 0}
.uinv-people{margin-top:12px;padding-top:10px;border-top:1px solid rgba(47,79,58,.14);scroll-margin-top:80px}
.uinv-people h3,.uinv-tasks h3,.uinv-owner-notes h3{margin:10px 0 6px;font-size:1rem}
.uinv-person{display:grid;gap:6px;padding:8px 10px;margin-bottom:8px;border-radius:12px;background:#fff;border:1px solid rgba(47,79,58,.2)}
.uinv-person-off{opacity:.7;background:#f5f5f2}
.uinv-person-head{display:grid;gap:2px;overflow-wrap:anywhere}
.uinv-person-form{display:grid;gap:4px;margin:6px 0 10px}
.uinv-register{background:#fffaf0;border-color:#e2b93b}
.uinv-area-check{scroll-margin-top:calc(var(--uinv-top) + var(--uinv-filter) + 10px)}
.uinv-area-check h2{margin:0 0 6px}
.uinv-area-check-done{background:#eef8f2;border-color:#86c5a0}
.uinv-meter{height:8px;border-radius:999px;background:#e7ece9;overflow:hidden;margin:2px 0 6px}
.uinv-meter span{display:block;height:100%;background:#0b7f4f;border-radius:999px;transition:width .2s}
.uinv-area-check-list{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}
.uinv-area-check-row{display:flex;align-items:center;gap:8px;padding:4px 4px 4px 10px;border-radius:12px;background:#fff;border:1px solid rgba(47,79,58,.18)}
.uinv-area-check-row-done{background:#f3f8f5}
.uinv-area-check-name{flex:1 1 auto;min-width:0;min-height:44px;display:flex;align-items:center;gap:6px;text-align:left;background:none;border:0;padding:0;font:inherit;font-weight:700;color:#1d3a2b;cursor:pointer;overflow-wrap:anywhere}
.uinv-area-check-name small{font-weight:500;color:#48656d}
.uinv-area-rule-name{cursor:default}
.uinv-area-check-row .uinv-btn{flex:none;min-height:44px}
.uinv-area-check-toggle{margin-top:8px;min-height:44px}
.uinv-area-check-row-wrap{flex-wrap:wrap}
.uinv-report-area-issue{color:#b42318}
.uinv-area-check-acts{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto}
.uinv-area-problem{flex:1 1 100%;display:grid;gap:6px;padding:4px 6px 6px 0}
.uinv-area-problem-note{display:block;color:#b42318;font-weight:700}
.uinv-area-check-name .uinv-area-problem-note{flex-basis:100%}
.uinv-area-check-row .uinv-area-check-name{flex-wrap:wrap}
.uinv-area-chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}
.uinv-area-chip{min-height:44px;padding:6px 12px;border-radius:999px;border:1px solid #e2b93b;background:#fff8e6;color:#7a5200;font:inherit;font-weight:700;font-size:.86rem;cursor:pointer}
.uinv-area-chip-done{border-color:#86c5a0;background:#eaf8f0;color:#0b5f3a}
.uinv-area-all-btn{width:100%;min-height:48px;margin-top:10px}
.uinv-area-note{margin-top:8px}
.uinv-area-mode{border:1px solid rgba(47,79,58,.2);border-radius:12px;padding:6px 12px 8px;margin:0 0 10px}
.uinv-area-mode legend{font-weight:700;padding:0 4px}
.uinv-area-mode small{color:#48656d;font-weight:500}
.uinv-area-rules summary{cursor:pointer;min-height:44px;display:list-item;padding:10px 0}
.uinv-area-rule-switch{min-width:64px}
.uinv-reg-fields{display:grid;gap:10px}
.uinv-profile-now{margin:0 0 10px;overflow-wrap:anywhere;line-height:1.5}
.uinv-hub-list{display:grid;gap:10px}
.uinv-hub-unit{display:grid;gap:4px}
.uinv-hub-unit .uinv-btn{margin-top:6px;justify-self:start;min-height:44px}
.uinv-hub-notes{font-weight:700;color:#7a5200;font-size:.88rem}
.uinv-hub-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:4px 0 12px}
.uinv-unit-switch{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;flex:1 1 220px;min-width:0;font-weight:700;color:#17313a}
.uinv-unit-switch select{flex:1 1 200px;min-width:0;max-width:100%;min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid rgba(47,79,58,.35);background:#fff;font-size:1rem;font-weight:700;color:#1d3a2b}
.uinv-hub-btn{min-height:44px;white-space:nowrap}
.uinv-lookup{margin:2px 0 0;padding:8px 10px;border-radius:10px;background:#eef3f1;color:#33545d;font-size:.86rem;font-weight:600;overflow-wrap:anywhere}
.uinv-lookup-ok{background:#eaf8f0;color:#0b5f3a}
.uinv-lookup-warn{background:#fff4d6;color:#7a5200}
.uinv-people-pending{margin:0 0 8px;padding:8px 10px;border-radius:10px;background:#fff4d6;color:#7a5200;font-weight:700;font-size:.88rem}
.uinv-person-status{font-size:.82rem;font-weight:700;color:#7a5200}
.uinv-person-status-ok{color:#0b5f3a}
a.uinv-btn{text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.uinv-tasks{background:#fbf8ef;border-color:#e2cf94}
.uinv-owner-notes{background:#fbf8ef;border-color:#e2b93b}
.uinv-task-row{display:grid;gap:8px;padding:10px;margin-bottom:8px;border-radius:12px;background:#fff;border:1px solid rgba(47,79,58,.2)}
.uinv-task-done{background:#f1f8f4;border-color:#b7e2c8}
.uinv-task-blocked{background:#fff3f1;border-color:#e39a92}
.uinv-task-why{color:#b42318;font-weight:600;overflow-wrap:anywhere}
.uinv-task-text{display:grid;gap:2px;overflow-wrap:anywhere}
.uinv-task-note{display:grid;gap:8px}
.uinv-task-form{display:grid;gap:10px;margin-top:10px}
.uinv-owner-reply{margin-top:4px;padding:6px 8px;border-radius:8px;background:#eef6f9;color:#102f3a}
.uinv-resolve{display:grid;gap:10px;padding:10px;border-radius:12px;background:#fff;border:1px solid rgba(47,79,58,.2);width:100%}
.uinv-btn.uinv-on{background:#2f4f3a;border-color:#2f4f3a;color:#fff}
.uinv-inbox{background:#f4f7fb;border-color:#a9bfd8}
.uinv-inbox-clear{background:#f1f8f4;border-color:#b7e2c8}
.uinv-inbox h2{margin:0 0 8px}
.uinv-inbox-rows{display:grid;gap:6px}
.uinv-inbox-row{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:6px 10px;text-align:left;background:#fff;border:1px solid rgba(47,79,58,.2);border-radius:10px;font:inherit;color:inherit;cursor:pointer}
.uinv-inbox-label{flex:1 1 auto;min-width:0}
.uinv-dmg-already{display:inline-block;margin-top:2px;padding:2px 8px;border-radius:999px;background:#fff3f1;border:1px solid #e39a92;color:#b42318;font-size:.78rem;font-weight:700}
.uinv-area-done{padding:2px 8px;border-radius:999px;background:#e6f4ec;color:#0b5f3a;font-size:.78rem;font-weight:700;white-space:nowrap}
.uinv-area-foot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin:4px 0 14px}
.uinv-area-foot .uinv-btn{min-height:44px}
.uinv-area-foot .uinv-area-showall{margin-right:auto}
.uinv-area-foot .uinv-area-how{flex:1 1 100%}
.uinv-area-pend{padding:2px 8px;border-radius:999px;background:#fff4d6;color:#7a5200;font-size:.78rem;font-weight:700;white-space:nowrap}
.uinv-todo{background:#fffaf0;border-color:#e2b93b;scroll-margin-top:calc(var(--uinv-top) + var(--uinv-filter) + 10px)}
.uinv-todo h2{margin:0 0 2px}
.uinv-todo-none{background:#eef8f2;border-color:#86c5a0}
.uinv-pend-row{display:flex;flex-direction:column;gap:4px;padding:10px 0;border-top:1px solid rgba(122,82,0,.15)}
.uinv-pend-title{color:#7a5200}
.uinv-pend-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
.uinv-pend-chips .uinv-btn{min-height:44px;max-width:100%}
.uinv-pend-chip{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.uinv-pend-more{border-style:dashed}
.uinv-chip-pend{border-color:#e2b93b;background:#fff4d6;color:#7a5200}
.uinv-chip-pend.uinv-chip-ok{border-color:#86c5a0;background:#e6f4ec;color:#0b5f3a}
.uinv-fn-status{display:block;margin:6px 0 0;font-weight:700;font-size:.85rem}
.uinv-fn-status-pend{color:#7a5200}
.uinv-fn-status-ok{color:#0b5f3a}
.uinv-fn-status-fail{color:#b42318}
.uinv-note-status{color:#7a5200;font-weight:700;font-size:.85rem}
.uinv-btn-ok{background:#e6f4ec;border-color:#7cc59b;color:#0b5f3a;font-weight:700}
.uinv-hello{background:#f1f8f4;border-color:#b7e2c8}
.uinv-areas-progress{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px}
.uinv-fn{background:#f4f7fb;border-color:#a9bfd8;scroll-margin-top:calc(var(--uinv-top) + var(--uinv-filter) + 10px)}
.uinv-fn .uinv-progress{margin:0}
.uinv-fn-list,.uinv-fn-edit-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.uinv-fn-allok{display:grid;gap:4px;margin:0 0 10px}
.uinv-fn-allok .uinv-btn{min-height:48px;width:100%}
.uinv-fn-row{display:grid;gap:8px;padding:10px;border-radius:12px;background:#fff;border:1px solid rgba(47,79,58,.2)}
.uinv-fn-row.uinv-fn-ok{border-color:#7cc59b;background:#f1f8f4}
.uinv-fn-row.uinv-fn-fail{border-color:#e39a92;background:#fff3f1}
.uinv-fn-what{display:flex;align-items:center;gap:10px;min-width:0}
.uinv-fn-text{display:grid;gap:2px;min-width:0;overflow-wrap:anywhere}
.uinv-fn-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.uinv-fn-btns .uinv-btn{min-height:44px;width:100%}
.uinv-fn-ok.uinv-on{background:#0b5f3a;border-color:#0b5f3a;color:#fff}
.uinv-fn-fail.uinv-on{background:#b42318;border-color:#b42318;color:#fff}
.uinv-fn-bat{grid-column:1/-1}
.uinv-fn-bat.uinv-on{background:#7a5200;border-color:#7a5200;color:#fff}
.uinv-fn-row.uinv-fn-bat-on{border-color:#e2b93b;background:#fffaf0}
.uinv-fn-edit-row{padding:8px;border-radius:12px;background:#fff;border:1px solid rgba(47,79,58,.2);display:grid;gap:8px}
.uinv-fn-edit-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.uinv-fn-edit-head .uinv-fn-text{flex:1 1 180px}
.uinv-fn-edit-btns{gap:6px;flex-wrap:nowrap}
.uinv-fn-edit-row .uinv-field .uinv-help,.uinv-fn-edit-row .uinv-field .uinv-meta,.uinv-fn-edit-row .uinv-field .uinv-msg{text-transform:none;letter-spacing:0;font-weight:400;font-size:.9rem}
.uinv-fn-results{margin-top:10px}
.uinv-fn-results h3{margin:0 0 6px;font-size:1rem}
.uinv-fn-results ul{margin:0;padding-left:0;list-style:none;display:grid;gap:4px}
.uinv-fn-res-fail{color:#b42318;font-weight:700}
.uinv-fn-res-ok{color:#0b5f3a}
.uinv-cam{font-size:.85rem}
.uinv-pending{background:#fff8e6;border-color:#e2c27a}
.uinv-prop{border-top:1px solid #ecdcae;padding:10px 0 2px;margin-top:10px;display:grid;gap:4px}
.uinv-prop-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
.uinv-prop-actions .uinv-btn{flex:1 1 120px}
.uinv-propose{margin-top:18px}
.uinv-action{margin-top:12px}
.uinv-propose-open{width:100%;min-height:48px}
.uinv-select{border:1px solid rgba(47,79,58,.28);border-radius:10px;padding:8px 10px;min-height:44px;font:inherit;font-size:16px;color:#102f3a;background:#fff;text-transform:none;letter-spacing:0;font-weight:400;width:100%}
.uinv-done{margin-top:18px;background:#f1f8f4;border-color:#b7e2c8}
.uinv-done .uinv-btn{width:100%;min-height:48px;font-size:1rem}
.uinv-lang{border:1px solid rgba(47,79,58,.24);border-radius:10px;padding:6px 8px;min-height:44px;background:#fff;font:inherit;font-size:16px;font-weight:700}
@media (max-width:640px){
  .uinv-overlay{padding:0;background:#fff}
  .uinv-panel{border-radius:0;box-shadow:none;max-width:none;min-height:100vh;min-height:100dvh;margin:0;padding:0 12px 16px;--uinv-gutter:12px}
  .uinv-head{margin:0 -12px 10px;padding:0 8px 0 12px;border-radius:0}
  .uinv h1{font-size:1.15rem}
  .uinv-form{grid-template-columns:1fr}
  .uinv-btn-sm,.uinv-tab{min-height:44px}
  .uinv-fields{width:100%;flex-wrap:wrap}
  .uinv-item>*{min-width:0}
  .uinv-extra{display:none;flex-basis:100%}
  .uinv-item-open .uinv-extra{display:grid}
  .uinv-photo-first{display:none}
  .uinv-item-open .uinv-photo-first{display:inline-block}
  .uinv-more{display:inline-flex;align-items:center;justify-content:center;margin-left:auto;min-width:44px;min-height:44px;padding:0 10px;border:1px solid rgba(47,79,58,.24);border-radius:10px;background:#fff;color:#235f72;font-size:.82rem;font-weight:700;cursor:pointer;white-space:nowrap}
  .uinv-sum{flex-direction:column;align-items:stretch}
  .uinv-bar{margin-left:-12px;margin-right:-12px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));box-shadow:0 -8px 24px rgba(20,32,26,.12)}
  .uinv-page .uinv-bar{margin:0}
  .uinv-listbar{justify-content:stretch}
  .uinv-listbar .uinv-btn{flex:1}
}
@media (max-width:359px){
  .uinv-step button{width:40px}
  .uinv-step{gap:3px}
  .uinv-num{width:56px!important}
  .uinv-base{min-width:48px}
  .uinv-fields{gap:6px}
  .uinv-more{padding:0 6px}
  .uinv-dmg-quick{padding:0 8px}
  .uinv-photo-quick{padding:0 8px}
}
`;
