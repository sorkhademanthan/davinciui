export const styles = `
.fd-root{
  --base:#f4ebe3;--ink:#35251c;--muted:#756251;--shine:#fffaf4fa;--shade:#a67b5a66;
  --accent:#f97316;--hot:#ffb16b;--cool:#f26d1d;
  --up:-.66em -.66em 1.38em var(--shine),.8em .86em 1.5em var(--shade);
  --down:inset .35em .38em .8em var(--shade),inset -.32em -.32em .7em var(--shine);
  container:deck / inline-size;width:100%;background:var(--base);color:var(--ink);
  font-family:inherit;font-weight:450;line-height:1.15;letter-spacing:-.025em;font-variant-numeric:tabular-nums;
}
.dark .fd-root{
  --base:#2b211b;--ink:#fff6ec;--muted:#ceb8a6;--shine:#433127cc;--shade:#120b07cf;
  --accent:#ff9550;--hot:#ffb878;--cool:#f5762a;
}
.fd-root *{box-sizing:border-box}
.fd-root button,.fd-root select,.fd-root input{cursor:pointer;margin:0;font:inherit;color:inherit;border:0;padding:0}
.fd-root button{transition:transform .18s,filter .18s}
.fd-root button:hover{filter:brightness(1.05);transform:translateY(-.1em)}
.fd-root button:active{transform:scale(.94)}
.fd-root :focus-visible,.fd-select:focus-within,.fd-tube:focus-within{outline:2px solid currentColor;outline-offset:4px}
.fd-root svg{width:1.26em;height:1.26em;flex-shrink:0;stroke-width:1.65}
.fd-root small{font-size:.8em;color:var(--muted);letter-spacing:0}
.fd-root strong{font-size:1.36em;font-weight:500;letter-spacing:-.05em}
.fd-raised,.fd-round,.fd-dial,.fd-pin,.fd-ring strong{
  background:var(--base);box-shadow:var(--up);
}
.fd-inset{box-shadow:var(--down)}
.fd-stage{
  font-size:min(1.78cqw,15px);display:grid;grid-template-columns:8em 28em 8em;
  grid-template-areas:'side center volume';align-items:center;justify-content:center;gap:2.55em;
  padding:4.7em 0;position:relative;
}
.fd-center{grid-area:center}
.fd-housing{border-radius:3.5em;padding:1.12em}
.fd-head{border-radius:2.72em;padding:1.23em .72em .72em}
.fd-top,.fd-strip,.fd-actions,.fd-console,.fd-bar,.fd-controls,.fd-select,.fd-start{
 display:flex;align-items:center;justify-content:space-between;
}
.fd-top{margin:0 .9em 1em;flex-direction:row-reverse}
.fd-clock{text-align:right}
.fd-clock{font-size:2.25em;line-height:1.12;letter-spacing:-.053em}
.fd-clock span{display:block;font-size:.48em;font-weight:500;letter-spacing:-.02em;color:var(--muted);margin-bottom:.24em}
.fd-actions{gap:.82em}
.fd-round,.fd-track,.fd-pin,.fd-ring,.fd-ring strong{display:grid;place-items:center;border-radius:50%}
.fd-round{width:2.8em;height:2.8em;box-shadow:-.31em -.36em .74em var(--shine),.34em .41em .74em var(--shade)}
.fd-round[aria-pressed=true]{box-shadow:var(--down);color:var(--accent)}
.fd-strip{min-height:4.55em;padding:.69em .83em .69em 1.55em;border-radius:3em;background:color-mix(in srgb,var(--base),var(--ink) 4%)}
.fd-name{font-size:1.38em;letter-spacing:-.045em;margin-top:.06em}
.fd-select{position:relative;padding:.82em 1.1em;border-radius:3em;gap:.42em;font-size:.92em;box-shadow:-.26em -.25em .6em var(--shine),.26em .32em .6em var(--shade)}
.fd-select svg{width:1em}
.fd-select select,.fd-tube input{position:absolute;inset:0;width:100%;height:100%;opacity:0}
.fd-console{padding:1.65em .55em .28em;gap:1.9em}
.fd-dial{position:relative;width:13.6em;height:13.6em;border-radius:50%;flex:none}
.fd-dial>svg,.fd-ring>svg{width:100%;height:100%;display:block}
.fd-pin,.fd-orb{position:absolute;inset:46%;box-shadow:-.16em -.16em .4em var(--shine),.16em .16em .37em var(--shade)}
.fd-orb{inset:20% 30% 40%;border-radius:50%;background:radial-gradient(at 25% 80%,#ffe0c2,var(--accent) 70%);transition:transform 1s linear}
.fd-readout{position:absolute;top:61%;left:0;right:0;text-align:center;line-height:1.22}
.fd-dial[data-breathing=false] .fd-readout{margin:auto;width:4.7em;background:var(--base);border-radius:.5em}
.fd-readout span{display:block;font-size:1.26em;letter-spacing:-.045em}
.fd-player{width:9em;display:grid;gap:.56em;justify-items:center}
.fd-track-name{font-size:.88em;text-align:center}
.fd-art{--wave-a:#ff8a3d;--wave-b:#ffe0b8;--wave-c:#ff6b2c;width:9em;height:9em;border-radius:2em;overflow:hidden;position:relative;background:radial-gradient(ellipse at 38% 50%,#5a2c13,#21130b 72%);box-shadow:var(--up),inset 0 1px 2px #ffffff42}
.fd-root[data-scene="1"] .fd-art{--wave-a:#ffab4a;--wave-b:#fff0c9;--wave-c:#ff8a1f;background:radial-gradient(at center,#4f3212,#211708 77%)}
.fd-root[data-scene="2"] .fd-art{--wave-a:#ff7b54;--wave-b:#ffd9c2;--wave-c:#ff5324;background:radial-gradient(at center,#4d2115,#21110c 80%)}
.fd-art svg{width:100%;height:100%;display:block}
.fd-dots{position:absolute;bottom:.86em;left:0;right:0;display:flex;justify-content:center;gap:.28em}
.fd-dots i{width:.3em;height:.3em;background:#ffffff55;border-radius:1em}
.fd-dots i[data-current=true]{background:#fff;width:.84em}
.fd-controls{justify-content:center;border-radius:3em;box-shadow:-.24em -.3em .72em var(--shine),.32em .4em .72em var(--shade)}
.fd-track{background:transparent;width:3em;height:2.85em}
.fd-track svg{width:1.15em}
.fd-track:nth-child(2) svg{width:1em}
.fd-bar{margin-top:1.65em;border-radius:5em;padding:1.12em;gap:1.5em}
.fd-root .fd-start{background:linear-gradient(150deg,var(--hot),var(--cool));height:4.45em;flex:1;justify-content:center;gap:.7em;border-radius:4em;color:#2a1408;font-weight:580;box-shadow:inset .13em .24em .55em #7c2d1280,inset -.22em -.24em .5em #ffe4c96b,0 .2em .85em #f9731632}
.fd-start svg{width:1.1em}
.fd-bar .fd-round{width:4.5em;height:4.5em;position:relative;box-shadow:var(--up);font-weight:550}
.fd-bar .fd-round:before{content:"";position:absolute;inset:.63em;border-radius:50%;box-shadow:var(--down)}
.fd-volume,.fd-quiet,.fd-streak{border-radius:4em;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.3em;text-align:center}
.fd-volume{grid-area:volume;height:23.1em;padding:1.55em 0 1.65em}
.fd-tube{position:relative;overflow:hidden;border-radius:3em;flex:1;width:3.9em;margin-top:.7em;background:color-mix(in srgb,var(--base),var(--ink) 4%)}
.fd-tube input{appearance:none;writing-mode:vertical-lr;direction:rtl;touch-action:none}
.fd-tube:after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;box-shadow:var(--down)}
.fd-fill{position:absolute;bottom:0;width:100%;background:linear-gradient(var(--hot),var(--cool));transition:height .14s ease-out}
.fd-fill:before,.fd-fill:after{content:"";position:absolute;background:var(--hot);width:170%;height:1.35em;top:-.28em;left:-32%;border-radius:50%;animation:fd-wave 3s ease-in-out infinite alternate}
.fd-fill:after{width:.32em;left:.75em;top:.7em;height:83%;border-radius:2em;background:linear-gradient(#fff6,transparent);animation:none}
@keyframes fd-wave{from{transform:rotate(-9deg) translateX(13%)}to{transform:rotate(9deg) translateX(-13%)}}
.fd-side{grid-area:side;display:grid;gap:1.6em}
.fd-quiet,.fd-streak{height:10.75em;gap:.61em;border-radius:3em}
.fd-quiet{font-size:.92em;height:11.68em}
.fd-switch{width:5.6em;height:2.94em;background:color-mix(in srgb,var(--base),var(--ink) 10%);border-radius:3em;display:flex;align-items:center;margin-top:.38em!important}
.fd-switch span{width:2.42em;height:2.42em;background:var(--base);box-shadow:.17em .22em .55em #16161452;border-radius:50%;transform:translateX(.27em);transition:transform .28s cubic-bezier(.2,1.35,.4,1)}
.fd-switch[aria-pressed=true]{background:linear-gradient(115deg,var(--accent),var(--hot))}
.fd-switch[aria-pressed=true] span{transform:translateX(2.9em)}
.fd-ring{width:5.5em;height:5.5em;position:relative}
.fd-ring>svg{position:absolute;inset:0}
.fd-ring strong{width:2.5em;height:2.5em;box-shadow:-.15em -.15em .42em var(--shine),.2em .25em .47em var(--shade)}
.fd-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@container deck (max-width: 700px){
 .fd-root[data-still=false] .fd-stage{grid-template-columns:8em 8em 8em;grid-template-areas:"center center center" "side side volume";gap:2em;font-size:min(3.12cqw,15px);padding:3em 0}
 .fd-root[data-still=false] .fd-side{grid-template-columns:1fr 1fr;gap:2em}
 .fd-root[data-still=false] .fd-volume{height:12em;padding:1em 0}
 .fd-root[data-still=false] .fd-streak{height:12em}
 .fd-root[data-still=false] .fd-quiet{height:13.04em}
 .fd-tube{margin-top:.25em}
 .fd-actions .fd-round{width:3.3em;height:3.3em}
 .fd-track{height:3.3em}
}
.fd-root[data-still=true] .fd-stage{font-size:1.09cqw;padding:0;height:100%}
.fd-root[data-still=true]{height:100%;pointer-events:none}
.fd-root[data-still=true] *,.fd-root[data-still=true] *:before{animation:none}
@media (prefers-reduced-motion: reduce){
 .fd-root *,.fd-root *:before{animation:none!important;transition:none!important}
 .fd-root .fd-orb{transform:scale(.6)!important}
}
`;
