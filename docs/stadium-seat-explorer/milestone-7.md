# Milestone 7 — final visual polish and recorded-audio integration

Status: **visual and audio-player implementation complete for local review; official anthem file not supplied**. No club recording, newly synthesized sound, external recording fetch, player likeness or official kit asset is bundled.

## Footballer realism

- 22 original procedural footballers, all with athletic body profiles, varied proportions (1.71–1.89 m), shaped torso/shorts, socks, fitted boots, soles/laces, articulated arms, hands, closed knee/elbow joints, sculpted heads, eyes and hair. Original red/navy, neutral and keeper palettes with woven jersey textures and generic numbers; not official team kit reproduction.
- Continuous distance-driven gait phases, fixed 0.44m local-space thigh/shin segments, ground-aware support feet, controlled kick/follow-through pose, separate head aim, direct passing direction, original panel-patterned ball and soft contact shadows. Original scripted match loop rather than a physics simulation, motion capture or real match.
- Shared instanced meshes, no new model or runtime dependency. Nearby spectator nose/hair refinements, slightly adjusted lighting, subtle turf wear. All seat IDs and review geometry unchanged.
- Default **demo** (not library defaults): 75% crowd and active players in the floodlit night preset. Daylight and golden hour remain available. Empty stadium/match-off are still configurable; integration and architectural previews preserve their own defaults.

## Recorded audio

The former optional procedural ambience was replaced with a recording-only player. The library stays silent by default. `audio`, `audioSrc` (authorized same-origin or local blob), `audioLabel`, `allowAudioUpload`, `audioVolume`, `audioLoop` provide integration. Repeat is opt-in by default in the library and enabled in the demo. The demo Sound disclosure accepts an authorized local file, plays only after Play, offers volume/fade/pause/remove, stops on hidden tab and disposes media/object URLs. Local selection does not upload audio. No external anthem or substitute is bundled. A supplied recording is required to hear Cant del Barça.

## Review

- Default: http://localhost:3000/demo/stadium-seat-explorer
- Close-up footballer: http://localhost:3000/demo/stadium-seat-explorer?inspection=player-detail&crowd=50&match=1
- Floodlit lower view: http://localhost:3000/demo/stadium-seat-explorer?environment=night&crowd=75&match=1&inspection=lower-goal
- Empty stadium: http://localhost:3000/demo/stadium-seat-explorer?crowd=0&match=0
- Direct mobile/reduced-motion view: http://localhost:3000/demo/stadium-seat-explorer?seat=1-12-12-7&stage=view&motion=reduce

## Verification and limits

- Pure tests: 89,664 IDs, 4,320 sampled camera paths, match continuity, player-profile winding/seams, 14,872 fixed-length leg poses, cyclic gait, local URL validation and volume bounds passed.
- Live review: pitch-side player detail, night lower seat at 75% (67,247 spectators, 22 players, 4.73M submitted triangles at 710×746), 390×844 reduced-motion seat preview at 50% (44,832 spectators, 22 players, compact Performance, 3.60M triangles, no horizontal overflow), default 50% matchday with 22 players.
- Live recording playback: selected a temporary **silent QA file**, verified no autoplay, Play status on, Pause status off, Remove disables playback; default restored silent. No anthem was fetched or played. Device-specific audio volume behavior needs real-device validation.
- Targeted ESLint, web TypeScript, docs/registry/asset validation, exact installable source and full production webpack build (713 pages) passed.
- Procedural character models are more anatomically believable at actual viewing distance but not photoreal scans; a scripted animation and simplified crowd remain. Physical mobile GPU, multitouch, cross-browser and final design approval in Milestone 8. No merge, commit or deployment.

## Match-night follow-up (24 Dec)

- Visual reference: FC Barcelona's [lighting partnership announcement](https://www.fcbarcelona.com/en/news/4059617/fc-barcelona-and-iluminacion-disano-join-forces-to-guarantee-utmost-innovation-in-interior-and-exterior-lighting-of-future-spotify-camp-nou/amp) confirms LED technology and smart control for the completed stadium; match-night photography was used to tune contrast, warm concourse accents, white lamps and illuminated pitch-side boards. The model remains an illustrative completed-stadium concept, not a precise photometric survey.
- Replaced uniformly spaced lamps with 24 banks of four angled LED emitters, lowered to the clear inner rim below the scoreboard. Two additive, depth-tested halo layers plus four cross-aimed overlapping light pools, balanced pitch exposure, darker crowd/roof and sky. No added real-time light count. Existing geometry, tiers, cameras, and seat IDs retained.
- Default interactive demo now night/75% with 22 players; explicit daylight/sunset, crowd and integration/inspection props still work. Compact sound and atmosphere settings can extend over the seat panel rather than being clipped, and the camera control hides while a disclosure is open.
- Audio: official [Cant del Barça information](https://www.fcbarcelona.com/en/club/identity/anthem) identifies the 2023 choir/orchestra version; a [fan sing-along project](https://www.fcbarcelona.com/en/football/first-team/noticies/1676604/lhimne-el-cantem-tots) is documented, but neither verifies the requested live chant with drums. [Club digital licensing contact](https://www.fcbarcelona.com/en/club/contacto) is available. No audio was downloaded, reconstructed or bundled. An authorized crowd-and-drums recording remains required.
- Verified live seat-level night view at 75%, default overview (67,248 spectators, 22 players, 4.96M submitted triangles), sound panel fully visible at 710x746, repeat checked by default and toggled without initiating playback. Pure tests include mocked media repeat/no autoplay/teardown; architecture checks, targeted ESLint, web TypeScript, docs/registry/assets passed. No merge, push or deployment.

## Reference render refinement — 24 December

The two supplied images depict the planned completed-stadium concept, not a survey of the current building. Retained the calibrated base geometry and seat inventory; rebuilt the visual roof detailing using paired lattice chords, diagonal webs, cable attachments, underside panel shading and supported floodlight banks. Replaced the old continuous text strip with three double-faced video boards displaying original simulated-match art (no broadcast feed), based on [the updated public three-scoreboard renders](https://www.mundodeportivo.com/en/soccer/20240305/680481/future-camp-nou-to-feature-three-big-video-scoreboards-unveiled-nrt.html). Exterior night view includes a pink/blue radial light skin and warm lit facade glazing; this is an illustrative lighting concept, not a verified as-built show.

Two instanced flag fabrics and poles are generated only at occupied seat IDs with a six-metre clearance from the selected eye. The regular demo now opens at upper Gol Sud (ring 3 / section 12 / row 12 / seat 13), 90% occupied, active match, night preset; compact seated stage takes more space while the booking panel scrolls. Overview, integration and explicit inspection routes remain available. The warm sunset preset also uses floodlights. New fixed inspection `upper-goal` shows a symmetrical perspective.

Review:
- [Interactive demo](http://localhost:3000/demo/stadium-seat-explorer)
- [Golden-hour upper goal](http://localhost:3000/demo/stadium-seat-explorer?inspection=upper-goal&environment=sunset&crowd=90&match=1)
- [Illuminated exterior](http://localhost:3000/demo/stadium-seat-explorer?inspection=exterior&environment=night&crowd=90&match=1)
- [Overview](http://localhost:3000/demo/stadium-seat-explorer?stage=overview)

Live checked upper-goal, upper-corner, exterior and interactive seat view; 80,697 spectators, 22 players, 76 flags in the reviewed upper-goal view at 710×746; ~6.97M submitted triangles at high before auto adjustment (not hardware GPU FPS). The architecture, camera path, player and recording URL tests, TypeScript, ESLint, registry/docs/assets passed. Full production build and physical-device performance QA not rerun in this refinement.

Audio research: [85,000 fans singing at the 2022 Bayern fixture](https://www.youtube.com/watch?v=nGTLIUoXOV0) and [Girona 2023 stadium performance](https://www.youtube.com/watch?v=9Rf9jBc5XAM) are leads to approach the recording owners, not downloadable licensed media. No drum presence or permission verified. [FC Barcelona digital licenses contact](https://www.fcbarcelona.com/en/club/contacto) can route rights inquiries. The recording-only playback integration remains silent until authorized material is provided. No audio fetched or played.

Exact visual likeness needs an authorized stadium BIM/CAD or scan, material maps and higher-fidelity crowd/player assets. This is still an illustrative procedural model, not an exact surveyed replica.
