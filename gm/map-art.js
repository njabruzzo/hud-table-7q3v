/* Crawler HUD GM: the map's artwork (hud-v48; the House themes' ground, emblems, paths and backdrops since hud-v51).
 * Terrain fills (SVG patterns), emblems (line icons) and which place, quarter and Floor gets which.
 * All drawn here from scratch; nothing is copied from the books' maps.
 * GMMapArt.defs()             → <defs> for a map SVG (patterns, gradients, emblems)
 * GMMapArt.place(f, id, kind) → { t: terrain, e: emblem, a: accent color }
 * GMMapArt.zone(id, i, f)     → the same for quarter i of a place
 * GMMapArt.emblem(k, x, y, s, color, cls)
 * GMMapArt.backdrop(style, f, W, H, opts) and helpers for corridors, roads, track, trains, halos.
 */
(function (root) {
  'use strict';

  // ---------- terrain patterns ----------
  const pat = (id, w, h, body, bg, extra) => `<pattern id="t-${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${extra || ''}>${bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}${body}</pattern>`;
  const TERRAIN = {
    stone: ['#1C242E', '#7F93A8', pat('stone', 60, 40, '<path d="M0 0h28v18H0zM28 0h32v14H28zM0 18h18v22H0zM18 18h24v22H18zM42 14h18v26H42z" fill="none" stroke="#2E3A48" stroke-width="2"/><path d="M8 6l6 5M47 24l-4 7M24 28l5 3" stroke="#27313D" stroke-width="1.2"/>', '#1C242E')],
    cinder: ['#20262D', '#FF9F1C', pat('cinder', 40, 24, '<path d="M0 1h40M0 13h40M20 1v12M1 13v11M39 13v11" stroke="#323D48" stroke-width="2"/><circle cx="7" cy="13" r="1.6" fill="#FF9F1C" opacity=".5"/><circle cx="31" cy="1" r="1.3" fill="#FF9F1C" opacity=".4"/><circle cx="21" cy="20" r="1" fill="#FF9F1C" opacity=".3"/>', '#20262D')],
    alley: ['#142A2A', '#4FD1C5', pat('alley', 48, 48, '<path d="M0 12h20v14h16V8h12M8 48V34h22v14M36 26h12" fill="none" stroke="#21443F" stroke-width="3"/><circle cx="14" cy="4" r="1.1" fill="#7CF2B0" opacity=".55"/><circle cx="40" cy="40" r="1.1" fill="#7CF2B0" opacity=".45"/><circle cx="28" cy="18" r=".9" fill="#7CF2B0" opacity=".4"/>', '#142A2A')],
    brick: ['#3A201B', '#E58B6A', pat('brick', 32, 16, '<path d="M0 .8h32M0 8.8h32M8 1v7M24 9v7" stroke="#57302A" stroke-width="1.6"/><rect x="10" y="2" width="12" height="5" fill="#5B4458" opacity=".25"/>', '#3A201B')],
    planks: ['#36271A', '#D9A066', pat('planks', 18, 60, '<path d="M1 0v60M10 34v26" stroke="#22180E" stroke-width="2"/><path d="M10 0v24" stroke="#2A1F13" stroke-width="1"/><ellipse cx="5" cy="44" rx="1.6" ry="3" fill="#291D11"/><path d="M14 8c1 3 1 6 0 9" stroke="#3F2E1E" stroke-width="1" fill="none"/>', '#36271A')],
    water: ['#0E2830', '#4FC3F7', pat('water', 48, 24, '<path d="M0 8q6-5 12 0t12 0t12 0t12 0" fill="none" stroke="#1F4B57" stroke-width="2"/><path d="M-6 19q6-5 12 0t12 0t12 0t12 0t12 0" fill="none" stroke="#183E48" stroke-width="1.6"/>', '#0E2830')],
    sewer: ['#182025', '#8BC34A', pat('sewer', 60, 40, '<path d="M0 0h60M0 14h60M30 0v14M0 26h60M0 40h60M15 26v14M45 26v14" stroke="#26313A" stroke-width="1.6"/><rect y="15" width="60" height="10" fill="#1E2E1E"/><path d="M0 20q5-3 10 0t10 0t10 0t10 0t10 0t10 0" fill="none" stroke="#3A5A2A" stroke-width="1.4"/>', '#182025')],
    swamp: ['#162517', '#8BC34A', pat('swamp', 50, 50, '<ellipse cx="14" cy="16" rx="10" ry="3" fill="none" stroke="#21391F" stroke-width="1.5"/><ellipse cx="36" cy="38" rx="9" ry="2.6" fill="none" stroke="#21391F" stroke-width="1.5"/><path d="M8 47V33M11 47V30M14 47V35M40 22V9M43 22V12" stroke="#3E5E2A" stroke-width="1.6" stroke-linecap="round"/><circle cx="30" cy="12" r="4" fill="#28431F"/><path d="M30 12l4-2" stroke="#162517" stroke-width="1.5"/>', '#162517')],
    sand: ['#47361F', '#F2C94C', pat('sand', 60, 40, '<path d="M0 30q15-12 30 0t30 0M-10 12q15-10 30 0t30 0t30 0" fill="none" stroke="#5E4829" stroke-width="2"/><circle cx="8" cy="20" r="1" fill="#6E5733"/><circle cx="44" cy="6" r="1" fill="#6E5733"/><circle cx="26" cy="36" r="1" fill="#6E5733"/><circle cx="52" cy="24" r=".8" fill="#6E5733"/>', '#47361F')],
    redrock: ['#3A2119', '#FF8A5B', pat('redrock', 56, 44, '<path d="M0 10l14-8 16 6 12-6 14 8M0 30l10-6 18 4 14-8 14 6" fill="none" stroke="#552F22" stroke-width="2"/><circle cx="22" cy="18" r="1.2" fill="#6E3B29"/><circle cx="46" cy="36" r="1.2" fill="#6E3B29"/>', '#3A2119')],
    snow: ['#2A3746', '#CFE3F5', pat('snow', 40, 40, '<path d="M0 30q10-6 20 0t20 0" fill="none" stroke="#3D5066" stroke-width="2"/><circle cx="6" cy="8" r="1.5" fill="#A8BDD1" opacity=".55"/><circle cx="24" cy="16" r="1.1" fill="#A8BDD1" opacity=".5"/><circle cx="34" cy="4" r="1.3" fill="#A8BDD1" opacity=".45"/><circle cx="14" cy="36" r="1" fill="#A8BDD1" opacity=".4"/>', '#2A3746')],
    ice: ['#1E3244', '#9FD8FF', pat('ice', 60, 60, '<path d="M0 20l18 6 10-12 20 4 12-10M10 60l8-18 22-4 8 12 12-4" fill="none" stroke="#3B5F7E" stroke-width="1.3"/><path d="M40 30l8-6" stroke="#6E96B8" stroke-width="1" opacity=".6"/>', '#1E3244')],
    alpine: ['#24303C', '#CFE3F5', pat('alpine', 56, 44, '<path d="M4 30l10-10 10 10zM30 40l10-10 10 10z" fill="#3B2D24"/><path d="M7 27l7-7 7 7-3-1-4 2-4-2z" fill="#B8CCDE" opacity=".6"/><path d="M33 37l7-7 7 7-3-1-4 2-4-2z" fill="#B8CCDE" opacity=".6"/><rect x="8" y="30" width="12" height="8" fill="#2E241D"/><rect x="34" y="40" width="12" height="4" fill="#2E241D"/><circle cx="44" cy="10" r="1.2" fill="#A8BDD1" opacity=".5"/>', '#24303C')],
    grass: ['#1B331C', '#9BE81A', pat('grass', 24, 24, '<path d="M4 20l2-8M8 22l-1-9M16 20l2-7M20 23l-2-8M12 10l1-6" stroke="#2E5A2B" stroke-width="1.6" stroke-linecap="round"/>', '#1B331C')],
    forest: ['#152A19', '#7BD389', pat('forest', 44, 44, '<circle cx="11" cy="11" r="9" fill="#1E3D24" stroke="#285233" stroke-width="1.5"/><circle cx="33" cy="29" r="10" fill="#1E3D24" stroke="#285233" stroke-width="1.5"/><circle cx="34" cy="6" r="5" fill="#1B3520"/><circle cx="9" cy="37" r="6" fill="#1B3520"/>', '#152A19')],
    flowers: ['#19301F', '#F28FC3', pat('flowers', 40, 40, '<ellipse cx="10" cy="12" rx="7" ry="3" transform="rotate(-30 10 12)" fill="#25472B"/><ellipse cx="30" cy="30" rx="7" ry="3" transform="rotate(40 30 30)" fill="#25472B"/><circle cx="28" cy="10" r="2.4" fill="#D86FA8" opacity=".75"/><circle cx="12" cy="31" r="2.2" fill="#F2C94C" opacity=".7"/><circle cx="36" cy="18" r="1.6" fill="#B48CFF" opacity=".7"/>', '#19301F')],
    dirt: ['#2C2318', '#C9A26B', pat('dirt', 40, 40, '<circle cx="8" cy="10" r="2" fill="#3A2E1F"/><circle cx="28" cy="6" r="1.5" fill="#3A2E1F"/><circle cx="20" cy="26" r="2.4" fill="#3A2E1F"/><circle cx="34" cy="34" r="1.6" fill="#3A2E1F"/><path d="M2 32q6-3 12 0" fill="none" stroke="#3A2E1F" stroke-width="1.4"/>', '#2C2318')],
    rubble: ['#25262A', '#B9B2A6', pat('rubble', 56, 56, '<path d="M4 8l10-4 6 8-8 6zM30 4l14 2 2 10-12 2zM12 32l12-4 6 10-10 8-8-4zM40 30l12 4-2 12-12-2z" fill="#33353B" stroke="#41444B" stroke-width="1.2"/><path d="M26 22l6 6M2 48l8-4" stroke="#1B1C1F" stroke-width="1.4"/>', '#25262A')],
    graves: ['#1E2227', '#B9C3CC', pat('graves', 36, 40, '<path d="M7 31V19a6 6 0 0 1 12 0v12z" fill="#343B44"/><path d="M28 13v14M24 17h8" stroke="#3E4650" stroke-width="2.4" stroke-linecap="round"/><path d="M0 34h36" stroke="#2A3037" stroke-width="1.5"/>', '#1E2227')],
    metal: ['#222930', '#9FB3C8', pat('metal', 40, 40, '<path d="M0 .8h40M.8 0v40" stroke="#313B46" stroke-width="1.6"/><circle cx="5" cy="5" r="1.6" fill="#40505F"/><circle cx="35" cy="5" r="1.6" fill="#40505F"/><circle cx="5" cy="35" r="1.6" fill="#40505F"/><circle cx="35" cy="35" r="1.6" fill="#40505F"/><path d="M12 22h16" stroke="#2B333C" stroke-width="2"/>', '#222930')],
    grate: ['#191F25', '#FF9F1C', pat('grate', 16, 16, '<path d="M0 0l16 16M16 0L0 16" stroke="#2C3640" stroke-width="1.4"/>', '#191F25')],
    tiles: ['#22272E', '#7FD3FF', pat('tiles', 32, 32, '<rect width="16" height="16" fill="#2B323B"/><rect x="16" y="16" width="16" height="16" fill="#2B323B"/><path d="M0 .5h32M.5 0v32" stroke="#1A1F25" stroke-width="1"/>', '#22272E')],
    checker: ['#3A1C1E', '#FF8A80', pat('checker', 24, 24, '<rect width="12" height="12" fill="#4D2426"/><rect x="12" y="12" width="12" height="12" fill="#4D2426"/><rect x="12" width="12" height="12" fill="#3B3232"/><rect y="12" width="12" height="12" fill="#3B3232"/>', '#3A1C1E')],
    carpet: ['#2B1D28', '#E39BD0', pat('carpet', 24, 24, '<path d="M12 2l10 10-10 10L2 12z" fill="none" stroke="#3D2938" stroke-width="1.6"/><circle cx="12" cy="12" r="1.6" fill="#4B3346"/>', '#2B1D28')],
    velvet: ['#2A1030', '#D63AF9', pat('velvet', 30, 30, '<path d="M0 15h30M15 0v30" stroke="#3A1A42" stroke-width="1"/><circle cx="15" cy="15" r="2.2" fill="#D63AF9" opacity=".35"/><circle cx="0" cy="0" r="1.4" fill="#F2C94C" opacity=".3"/>', '#2A1030')],
    gold: ['#352B12', '#F2C94C', pat('gold', 30, 30, '<path d="M15 0l15 15-15 15L0 15z" fill="none" stroke="#56461C" stroke-width="1.6"/><circle cx="15" cy="15" r="2" fill="#6E5A22"/>', '#352B12')],
    neon: ['#12101F', '#FF4FA3', pat('neon', 60, 60, '<rect x="2" y="20" width="18" height="40" fill="#1C1830"/><rect x="26" y="8" width="14" height="52" fill="#1A1630"/><rect x="44" y="28" width="16" height="32" fill="#1C1830"/><path d="M6 46h10" stroke="#FF4FA3" stroke-width="2" opacity=".55"/><path d="M33 16v14" stroke="#43C6F7" stroke-width="2" opacity=".5"/><path d="M50 4l-4 10M14 4l-4 10M58 40l-4 10" stroke="#34446C" stroke-width="1.2"/>', '#12101F')],
    webs: ['#1B1F23', '#C8D3DC', pat('webs', 60, 60, '<path d="M30 30L0 0M30 30L60 0M30 30L0 60M30 30L60 60M30 30V0M30 30v30M30 30H0M30 30h30" stroke="#353E47" stroke-width="1"/><path d="M22 22h16v16H22zM14 14h32v32H14z" fill="none" stroke="#353E47" stroke-width="1"/><path d="M6 6h48v48H6z" fill="none" stroke="#2C343C" stroke-width="1"/>', '#1B1F23')],
    trash: ['#25261B', '#D8C16A', pat('trash', 48, 48, '<path d="M0 40q12-18 24 0q12-16 24 0v8H0z" fill="#33331F"/><path d="M0 16q10-12 20 0" fill="#2F2F1E"/><rect x="8" y="30" width="5" height="3" fill="#6B4A2A" opacity=".7"/><rect x="30" y="34" width="4" height="4" fill="#3E5A6B" opacity=".7"/><rect x="38" y="12" width="5" height="2" fill="#6B2F2F" opacity=".7"/><circle cx="20" cy="10" r="1.6" fill="#6E6A4A"/>', '#25261B')],
    cave: ['#171B23', '#4FC3F7', pat('cave', 56, 56, '<path d="M0 12l12-8 14 6 10-8 20 8v8l-14 6-16-4-14 6L0 22zM6 40l14-6 16 6 20-6v14l-18 6-16-4L6 52z" fill="#1F2530" stroke="#2A313D" stroke-width="1.2"/><circle cx="30" cy="30" r="1.4" fill="#4FC3F7" opacity=".45"/><circle cx="48" cy="46" r="1" fill="#4FC3F7" opacity=".4"/><circle cx="10" cy="30" r="1" fill="#4FC3F7" opacity=".35"/>', '#171B23')],
    pixel: ['#1C3322', '#9BE81A', pat('pixel', 32, 32, '<rect x="0" y="0" width="8" height="8" fill="#26462C"/><rect x="16" y="8" width="8" height="8" fill="#26462C"/><rect x="8" y="24" width="8" height="8" fill="#3A2E1F"/><rect x="24" y="24" width="8" height="8" fill="#3A2E1F"/><rect x="25" y="2" width="5" height="5" fill="#F2C94C" opacity=".55"/>', '#1C3322')],
    sky: ['#1A3150', '#BFE3FF', pat('sky', 80, 50, '<path d="M10 30a8 8 0 0 1 14-6 10 10 0 0 1 18 3 7 7 0 0 1-2 13H14a6 6 0 0 1-4-10z" fill="#28476B"/><path d="M52 12a5 5 0 0 1 9-3 6 6 0 0 1 11 2 4 4 0 0 1-1 8H55a4 4 0 0 1-3-7z" fill="#24405F"/>', '#1A3150')],
    sea: ['#0D2140', '#5BB8FF', pat('sea', 40, 20, '<path d="M0 10l10-6 10 6 10-6 10 6" fill="none" stroke="#1C3D69" stroke-width="2"/><path d="M-10 20l10-6 10 6 10-6 10 6 10-6" fill="none" stroke="#163358" stroke-width="1.4"/>', '#0D2140')],
    pudding: ['#3A2630', '#F2A7C3', pat('pudding', 50, 50, '<circle cx="14" cy="14" r="10" fill="#4A3140"/><circle cx="38" cy="34" r="12" fill="#4A3140"/><circle cx="11" cy="10" r="3" fill="#5C3D4E"/><circle cx="34" cy="29" r="3.5" fill="#5C3D4E"/>', '#3A2630')],
    void: ['#06080B', '#8A7BFF', pat('void', 40, 40, '<circle cx="8" cy="12" r=".9" fill="#1D2534"/><circle cx="30" cy="26" r=".9" fill="#1D2534"/><circle cx="20" cy="36" r=".7" fill="#1D2534"/>', '#06080B')],
    circus: ['#3B1A20', '#FF8A80', pat('circus', 36, 36, '<rect width="18" height="36" fill="#4A3B30"/><circle cx="9" cy="6" r="1.4" fill="#F2C94C" opacity=".5"/>', '#3B1A20')],
    lockers: ['#451B20', '#FF6B6B', pat('lockers', 20, 48, '<rect x="1.5" y="2" width="17" height="44" rx="1" fill="none" stroke="#2C1114" stroke-width="1.6"/><path d="M5 8h10M5 11h10M5 14h10" stroke="#5E2A30" stroke-width="1.2"/><rect x="13" y="24" width="2" height="5" fill="#2C1114"/>', '#451B20')],
    market: ['#2E2418', '#F2C94C', pat('market', 48, 30, '<path d="M0 0h48v8H0z" fill="#4A3A1E"/><path d="M0 0h8v8H0zM16 0h8v8h-8zM32 0h8v8h-8z" fill="#5E2E2E"/><path d="M0 8q4 4 8 0t8 0t8 0t8 0t8 0t8 0" fill="#2E2418"/><rect x="6" y="16" width="14" height="10" fill="#3A2E1F"/><rect x="28" y="16" width="14" height="10" fill="#3A2E1F"/>', '#2E2418')],
    road: ['#1B1E22', '#F2C94C', pat('road', 40, 40, '<path d="M0 20h40" stroke="#4A4A3A" stroke-width="2" stroke-dasharray="8 8"/><path d="M6 6l4 3M30 32l5-2" stroke="#262A2F" stroke-width="1.5"/>', '#1B1E22')],
    mudbrick: ['#463724', '#F2C94C', pat('mudbrick', 36, 18, '<path d="M0 .8h36M0 9.8h36M12 1v8M30 10v8" stroke="#5B472F" stroke-width="1.6"/>', '#463724')],
    maze: ['#1E1B29', '#B48CFF', pat('maze', 40, 40, '<path d="M0 10h30v20H10V20h10M40 30h-6M30 0v4" fill="none" stroke="#352F4A" stroke-width="3"/>', '#1E1B29')],
    rainbow: ['#1D1A2D', '#FF8AE2', pat('rainbow', 60, 60, '<rect width="10" height="60" fill="#FF5A4F" opacity=".22"/><rect x="10" width="10" height="60" fill="#FF9F1C" opacity=".22"/><rect x="20" width="10" height="60" fill="#F8C008" opacity=".22"/><rect x="30" width="10" height="60" fill="#3DDC84" opacity=".22"/><rect x="40" width="10" height="60" fill="#43C6F7" opacity=".22"/><rect x="50" width="10" height="60" fill="#B48CFF" opacity=".22"/>', '#1D1A2D', ' patternTransform="rotate(-30)"')],
    lab: ['#1C1828', '#B48CFF', pat('lab', 30, 30, '<path d="M0 15h30M15 0v30" stroke="#33294D" stroke-width="2"/><circle cx="15" cy="15" r="2.4" fill="#B48CFF" opacity=".35"/>', '#1C1828')],
    rails: ['#15191F', '#E6EEF5', pat('rails', 24, 40, '<rect x="2" y="0" width="20" height="5" fill="#3A3226"/><rect x="2" y="20" width="20" height="5" fill="#3A3226"/><path d="M6 0v40M18 0v40" stroke="#5A6470" stroke-width="2"/>', '#15191F')],
    // hud-v51: the House themes' ground
    gingerbread: ['#47301C', '#F2D7B0', pat('gingerbread', 40, 30, '<path d="M0 10q5 5 10 0t10 0t10 0t10 0" fill="none" stroke="#E8D8C0" stroke-width="2" opacity=".45"/><path d="M0 25q5 5 10 0t10 0t10 0t10 0" fill="none" stroke="#E8D8C0" stroke-width="1.4" opacity=".3"/><circle cx="8" cy="18" r="2.2" fill="#D63A5A" opacity=".55"/><circle cx="28" cy="4" r="2" fill="#3DDC84" opacity=".45"/>', '#47301C')],
    candy: ['#3A1C20', '#FF8A9A', pat('candy', 24, 24, '<rect width="24" height="8" fill="#5E2A30"/><rect y="12" width="24" height="5" fill="#6E5E62" opacity=".55"/>', '#3A1C20', ' patternTransform="rotate(-35)"')],
    giftwrap: ['#173222', '#FF5A6E', pat('giftwrap', 40, 40, '<rect x="17" width="6" height="40" fill="#7A1E2A" opacity=".8"/><rect y="17" width="40" height="6" fill="#7A1E2A" opacity=".8"/><circle cx="8" cy="8" r="1.6" fill="#F2C94C" opacity=".6"/><circle cx="32" cy="32" r="1.6" fill="#F2C94C" opacity=".6"/><path d="M14 14c4-6 8-2 6 2M26 14c-4-6-8-2-6 2" fill="none" stroke="#B83A4A" stroke-width="1.6"/>', '#173222')],
    coal: ['#111216', '#FF7A3A', pat('coal', 44, 44, '<path d="M4 10l8-5 8 4-2 8-9 2zM26 6l10 2 2 9-8 3-6-6zM10 30l9-4 7 6-4 8-10-1zM30 28l9 1 2 9-8 4-5-6z" fill="#1E1F25" stroke="#2A2B32" stroke-width="1"/><circle cx="20" cy="22" r="1.3" fill="#FF7A3A" opacity=".7"/><circle cx="38" cy="22" r="1" fill="#FF7A3A" opacity=".5"/><circle cx="6" cy="40" r="1" fill="#FF7A3A" opacity=".45"/>', '#111216')],
    rock: ['#25282E', '#C9D2DC', pat('rock', 60, 48, '<path d="M0 30l14-12 12 6 14-14 20 10v28H0z" fill="#2E323A"/><path d="M14 18l4 10M40 10l-4 14M26 24l8 8" stroke="#3A3F48" stroke-width="1.4"/><path d="M0 46l18-6 16 4 26-8" fill="none" stroke="#1C1F24" stroke-width="2"/>', '#25282E')],
    girder: ['#26100F', '#FF5A4F', pat('girder', 64, 40, '<path d="M0 6h64v6H0zM0 28h64v6H0z" fill="#7A1E1A"/><path d="M0 12l16 16M16 12 0 28M16 12l16 16M32 12 16 28M32 12l16 16M48 12 32 28M48 12l16 16M64 12 48 28" stroke="#5E1714" stroke-width="2.4"/><circle cx="8" cy="9" r="1.2" fill="#C9C2B0"/><circle cx="40" cy="9" r="1.2" fill="#C9C2B0"/><circle cx="24" cy="31" r="1.2" fill="#C9C2B0"/><circle cx="56" cy="31" r="1.2" fill="#C9C2B0"/>', '#26100F')],
    mall: ['#262B31', '#7FE3A0', pat('mall', 48, 48, '<rect width="24" height="24" fill="#2D333A"/><rect x="24" y="24" width="24" height="24" fill="#2D333A"/><path d="M0 .5h48M.5 0v48M24 0v48M0 24h48" stroke="#1C2025" stroke-width="1"/><path d="M4 20l14-14" stroke="#4A5560" stroke-width="1" opacity=".5"/>', '#262B31')],
    parking: ['#1A1C1F', '#F2F5F8', pat('parking', 60, 50, '<path d="M2 0v22M20 0v22M38 0v22M56 0v22" stroke="#C9CDD2" stroke-width="2" opacity=".45"/><path d="M0 34h60" stroke="#F2C94C" stroke-width="2" stroke-dasharray="8 8" opacity=".4"/><circle cx="12" cy="44" r="3" fill="#121416"/>', '#1A1C1F')],
    crater: ['#0C140D', '#7FE3A0', pat('crater', 60, 60, '<path d="M30 30L4 10M30 30l26-14M30 30l-8 28M30 30l24 22M30 30L2 42" stroke="#3DDC84" stroke-width="1.4" opacity=".55"/><circle cx="30" cy="30" r="6" fill="#1F4A2A"/><circle cx="30" cy="30" r="2.5" fill="#7FE3A0" opacity=".7"/>', '#0C140D')],
    hedge: ['#12291A', '#9BE81A', pat('hedge', 36, 36, '<circle cx="8" cy="8" r="7" fill="#1A3A22"/><circle cx="26" cy="10" r="8" fill="#183520"/><circle cx="14" cy="26" r="8" fill="#1A3A22"/><circle cx="32" cy="30" r="6" fill="#183520"/><circle cx="10" cy="6" r="1.4" fill="#3E7A2A" opacity=".7"/><circle cx="24" cy="28" r="1.4" fill="#3E7A2A" opacity=".6"/>', '#12291A')],
    glass: ['#18222D', '#BFE3FF', pat('glass', 50, 50, '<path d="M0 50L50 0M-10 30L30-10M20 60L60 20" stroke="#4A6A85" stroke-width="2" opacity=".45"/><path d="M0 25h50M25 0v50" stroke="#2A3A4A" stroke-width="1"/><path d="M8 40l6-6" stroke="#BFE3FF" stroke-width="1" opacity=".5"/>', '#18222D')],
    junk: ['#28231A', '#D8C16A', pat('junk', 56, 56, '<circle cx="12" cy="12" r="8" fill="none" stroke="#3A3324" stroke-width="4"/><rect x="28" y="6" width="20" height="12" rx="2" fill="#3A3324" transform="rotate(12 38 12)"/><path d="M4 40l18-4 6 10-20 6z" fill="#332D20"/><rect x="34" y="34" width="14" height="14" fill="#3E4A52" opacity=".6"/><circle cx="26" cy="28" r="1.4" fill="#D8C16A" opacity=".5"/>', '#28231A')],
    oil: ['#0A0A0D', '#B48CFF', pat('oil', 70, 50, '<path d="M0 20q18-14 35 0t35 0" fill="none" stroke="#B48CFF" stroke-width="2" opacity=".18"/><path d="M0 26q18-14 35 0t35 0" fill="none" stroke="#3DDC84" stroke-width="2" opacity=".14"/><path d="M0 32q18-14 35 0t35 0" fill="none" stroke="#F2C94C" stroke-width="2" opacity=".12"/>', '#0A0A0D')],
    rust: ['#3A2214', '#E58B4A', pat('rust', 40, 40, '<path d="M0 .8h40M.8 0v40" stroke="#4A2C1A" stroke-width="1.6"/><circle cx="10" cy="12" r="3" fill="#6E3A1A" opacity=".8"/><circle cx="28" cy="26" r="4" fill="#5E3218" opacity=".8"/><circle cx="30" cy="8" r="1.4" fill="#E58B4A" opacity=".45"/><circle cx="8" cy="32" r="1.2" fill="#E58B4A" opacity=".4"/>', '#3A2214')],
    midway: ['#2B2016', '#FF8A80', pat('midway', 44, 44, '<circle cx="6" cy="8" r="1" fill="#6E5233"/><circle cx="20" cy="18" r="1" fill="#6E5233"/><circle cx="36" cy="6" r="1" fill="#6E5233"/><circle cx="12" cy="34" r="1" fill="#6E5233"/><circle cx="30" cy="38" r="1" fill="#6E5233"/><rect x="24" y="26" width="10" height="5" rx="1" fill="#B83A3A" opacity=".45" transform="rotate(-20 29 28)"/><circle cx="8" cy="22" r="2" fill="#F2C94C" opacity=".3"/>', '#2B2016')],
    bigtop: ['#3A1418', '#FFD36B', pat('bigtop', 32, 32, '<rect width="16" height="32" fill="#4E3A2E"/><circle cx="8" cy="6" r="1.2" fill="#FFD36B" opacity=".45"/>', '#3A1418')],
  };

  // ---------- emblems (24 × 24 line icons) ----------
  const EMB = {
    gear: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    trailer: '<rect x="2" y="7" width="16" height="10" rx="1.5"/><path d="M18 14h4M6 10h3v3H6zM12 10h3v7"/><circle cx="7" cy="18.5" r="1.8"/>',
    roach: '<ellipse cx="12" cy="13" rx="5" ry="7"/><path d="M12 6V4M10 4 7 1M14 4l3-3M7 10 3 8M7 14H2M7 17l-4 3M17 10l4-2M17 14h5M17 17l4 3M12 8v12"/>',
    reeds: '<path d="M5 22c0-6 1-10 3-14M10 22c0-7 0-11 1-16M15 22c0-5 1-9 4-12M3 22h18M8 8c-1-2 0-4 1-5M11 6c0-2 1-3 2-4"/>',
    lamp: '<path d="M12 22V11M9 22h6M8 7l4-4 4 4v4H8zM10 11h4"/>',
    paw: '<circle cx="7" cy="9" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="9" r="2"/><path d="M7.5 16c0-3 2-5 4.5-5s4.5 2 4.5 5c0 2-2 3-4.5 3S7.5 18 7.5 16z"/>',
    rat: '<path d="M3 15c2-5 6-7 11-6 3 .6 5 3 5 5h-4M14 9l1-3 2 1M3 15c-1 2 0 4 3 4h8M6 19c-3 0-4 2-3 3"/><circle cx="16" cy="11" r=".8"/>',
    spider: '<circle cx="12" cy="13" r="3"/><circle cx="12" cy="8.5" r="1.8"/><path d="M9 12 4 8M9 14l-5 1M9.5 15.5 6 20M15 12l5-4M15 14l5 1M14.5 15.5 18 20"/>',
    pizza: '<path d="M3 5c6-3 12-3 18 0L12 22z"/><path d="M4.5 8c5-2 10-2 15 0"/><circle cx="10" cy="11" r="1.2"/><circle cx="14" cy="14" r="1.2"/>',
    door: '<path d="M6 21V4h12v17M3 21h18M14 12h.5"/>',
    stairs: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
    bed: '<path d="M3 18V8M3 14h18v4M21 18v-4a3 3 0 0 0-3-3h-7v3M7 11.5h.5"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5"/>',
    gift: '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0"/>',
    pig: '<ellipse cx="12" cy="13" rx="8" ry="6"/><ellipse cx="12" cy="14" rx="3" ry="2"/><path d="M6 8 5 4l4 3M18 8l1-4-4 3M8 19v2M16 19v2"/><circle cx="9" cy="11" r=".6"/><circle cx="15" cy="11" r=".6"/>',
    skull: '<path d="M12 3a8 8 0 0 0-8 8c0 3 1.5 5 4 6v3h8v-3c2.5-1 4-3 4-6a8 8 0 0 0-8-8zM10 20v-2M14 20v-2"/><circle cx="9" cy="11.5" r="1.5"/><circle cx="15" cy="11.5" r="1.5"/>',
    jug: '<path d="M9 3h6M10 3v3c-3 1-5 4-5 8v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6c0-4-2-7-5-8V3"/><path d="M8 13h8M17 9c2 0 3 1 3 3"/>',
    tentacle: '<path d="M5 21c-2-5 2-7 4-10s1-6-2-6-3 3-1 4M12 21c1-5 6-6 8-9s1-6-2-6-3 3-1 4"/>',
    bone: '<path d="M8 8l8 8"/><circle cx="6" cy="5.5" r="2"/><circle cx="4.5" cy="8" r="2"/><circle cx="18" cy="18.5" r="2"/><circle cx="19.5" cy="16" r="2"/>',
    joystick: '<rect x="3" y="14" width="18" height="7" rx="2"/><path d="M12 14V7M7 17.5h.5M16 17.5h2"/><circle cx="12" cy="5" r="2.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    cart: '<path d="M3 4h2l3 11h10l3-8H7"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>',
    brain: '<path d="M12 5a3 3 0 0 0-5.5-1A3 3 0 0 0 4 8a3 3 0 0 0 0 5 3 3 0 0 0 3 5 3 3 0 0 0 5 1zM12 5a3 3 0 0 1 5.5-1A3 3 0 0 1 20 8a3 3 0 0 1 0 5 3 3 0 0 1-3 5 3 3 0 0 1-5 1zM12 5v14"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    mountain: '<path d="M2 20 9 7l4 6 3-4 6 11z"/><path d="M7.5 10 9 7l1.8 2.7-1.3 1.3z"/>',
    fedora: '<path d="M2 16c3 2 17 2 20 0M5 15.5 7 8c1-2 3-1 5 0s4-2 5 0l2 7.5M6.5 12.5c3 1 8 1 11 0"/>',
    snowflake: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
    tomb: '<path d="M6 21V10a6 6 0 0 1 12 0v11M3 21h18M12 9v6M9.5 11.5h5"/>',
    pencil: '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4M4 20l5-1"/>',
    feather: '<path d="M20 4C12 4 6 10 6 18v2M6 18 20 4M10 14h5M8 16h4M13 11h4"/>',
    crystal: '<path d="M12 2 21 7v10l-9 5-9-5V7z"/><path d="M12 2 7 13h10zM3 7l4 6M21 7l-4 6M7 13l5 9 5-9"/>',
    tent: '<path d="M3 20 12 4l9 16zM12 4v16M8 20l4-7 4 7M12 4V2l3 1-3 1"/>',
    train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8 21l2-4M16 21l-2-4"/><circle cx="9" cy="13.5" r=".8"/><circle cx="15" cy="13.5" r=".8"/>',
    castle: '<path d="M4 21V9l2 1V6l2 1V5h8v2l2-1v4l2-1v12zM10 21v-4h4v4"/>',
    wave: '<path d="M2 15c3-3 5-3 7 0s4 3 6 0 4-3 7 0M2 10c3-3 5-3 7 0s4 3 6 0 4-3 7 0"/>',
    mine: '<circle cx="12" cy="12" r="5.5"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M5.3 18.7l2.8-2.8M15.9 8.1l2.8-2.8"/>',
    ship: '<path d="M3 17h18l-3 4H6zM12 3v14M12 4l7 10h-7M12 6 6 14h6"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z"/>',
    bat: '<path d="M2 8c3 0 5 2 6 5 1-2 2.5-3 4-3s3 1 4 3c1-3 3-5 6-5-1 3-1 7 1 10-3-1-5-1-7 1-1-2-2.5-3-4-3s-3 1-4 3c-2-2-4-2-7-1 2-3 2-7 1-10z"/>',
    spiral: '<path d="M12 12a1 1 0 1 1 1-1 3 3 0 1 1-3 3 5 5 0 1 1 5-5 7 7 0 1 1-7 7"/>',
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
    tree: '<path d="M12 2 5 12h4l-4 6h14l-4-6h4zM12 18v4"/>',
    moon: '<path d="M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11z"/>',
    pyramid: '<path d="M2 20h20L12 4zM7 12h10M5 16h14"/>',
    dome: '<path d="M3 19a9 9 0 0 1 18 0zM3 19h18M12 10V6M5.5 14.5 12 12l6.5 2.5"/>',
    well: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v11c0 1.7 3.6 3 8 3s8-1.3 8-3V6M12 9v8"/>',
    leaf: '<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l9-9"/>',
    blimp: '<ellipse cx="11" cy="9" rx="9" ry="4.5"/><path d="M20 9l2-3v6zM8 13.5h6v3H8z"/>',
    rainbow: '<path d="M2 18a10 10 0 0 1 20 0M5.5 18a6.5 6.5 0 0 1 13 0M9 18a3 3 0 0 1 6 0"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    wrench: '<path d="M14 7a4 4 0 1 1 3 3l-9 9a2 2 0 0 1-3-3l9-9z"/>',
    egg: '<path d="M12 3c4 0 7 6 7 11a7 7 0 0 1-14 0c0-5 3-11 7-11z"/><path d="M8 12l2 2 2-2 2 2 2-2"/>',
    ghost: '<path d="M5 21V10a7 7 0 0 1 14 0v11l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2z"/><circle cx="9.5" cy="10" r="1"/><circle cx="14.5" cy="10" r="1"/>',
    cage: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M8 4v16M13 4v16M18 4v16M3 12h18"/>',
    flower: '<circle cx="12" cy="8" r="2"/><circle cx="8" cy="8" r="2"/><circle cx="16" cy="8" r="2"/><circle cx="12" cy="4" r="2"/><circle cx="12" cy="12" r="2"/><path d="M12 14v8M12 18c-2-2-4-2-5-1"/>',
    market: '<path d="M3 9h18l-2-5H5zM3 9c0 1.5 1.5 2.5 3 2.5S9 10.5 9 9c0 1.5 1.5 2.5 3 2.5S15 10.5 15 9c0 1.5 1.5 2.5 3 2.5S21 10.5 21 9M5 11v9h14v-9M10 20v-5h4v5"/>',
    mug: '<path d="M4 8h12v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM16 10h2a3 3 0 0 1 0 6h-2M7 4v2M10 3v3M13 4v2"/>',
    lightning: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    flask: '<path d="M9 3h6M10 3v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-10V3M7 15h10"/>',
    anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M5 13a7 7 0 0 0 14 0M8 11h8M3 13h3M18 13h3"/>',
    church: '<path d="M12 2v4M10 4h4M6 21V11l6-5 6 5v10M3 21h18M10 21v-5h4v5"/>',
    crown: '<path d="M3 18 4 7l5 5 3-7 3 7 5-5 1 11zM3 21h18"/>',
    house: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
    cupcake: '<path d="M6 12h12l-2 9H8zM5 12a7 5 0 0 1 14 0M9 12v9M15 12v9M12 3c1 1 1 2 0 3"/>',
    fire: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4 3 7 7 7z"/>',
    crowd: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 21c0-4 3-7 6-7s6 3 6 7M10 21c0-4 3-7 6-7s6 3 6 7"/>',
    cocktail: '<path d="M4 4h16l-8 9zM12 13v8M8 21h8M8 7.5h8"/>',
    megaphone: '<path d="M3 10v4h4l9 5V5L7 10zM18 9a3 3 0 0 1 0 6M7 14l1 6h3l-1-5"/>',
    tape: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><circle cx="16" cy="11" r="2"/><path d="M10 11h4M6 19l2-4h8l2 4"/>',
    chalice: '<path d="M7 3h10v4a5 5 0 0 1-10 0zM12 12v6M8 21h8M9 18h6"/>',
    balloon: '<path d="M12 3a5 6 0 0 1 5 6c0 4-3 7-5 7s-5-3-5-7a5 6 0 0 1 5-6zM11 18h2l-1-2zM12 18c0 2-2 2-2 4"/>',
    dumbbell: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
    path: '<path d="M5 19c4 0 4-6 7-6s3-6 7-6M5 19h.5M19 7h.5"/>',
    // hud-v51: the House themes
    barrel: '<path d="M6.5 3h11c1.2 2.7 1.8 5.7 1.8 9s-.6 6.3-1.8 9h-11C5.3 18.3 4.7 15.3 4.7 12s.6-6.3 1.8-9z"/><path d="M5 8h14M5 16h14M12 3v18"/>',
    meteor: '<circle cx="15" cy="9" r="5"/><path d="M11 13 3 21M10 10 3 14M14 14l-4 7M13.5 7.5h.5M16.5 10.5h.5"/>',
    cheese: '<path d="M3 18h18v-7L3 18zM3 18 12 5l9 6"/><circle cx="10" cy="15.5" r="1.3"/><circle cx="16" cy="14" r="1"/>',
    magnet: '<path d="M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3z"/><path d="M6 7h4M14 7h4"/>',
    fly: '<ellipse cx="12" cy="14.5" rx="3" ry="5"/><circle cx="12" cy="8" r="2.2"/><path d="M9 12C5 9 2.5 11 3.5 13.5s4.5.5 5.5-.5M15 12c4-3 6.5-1 5.5 1.5s-4.5.5-5.5-.5M10.5 19.5 8 22M13.5 19.5 16 22M10.5 6.5 9 4M13.5 6.5 15 4"/>',
    wheel: '<circle cx="12" cy="10" r="7"/><circle cx="12" cy="10" r="1.5"/><path d="M12 3v14M5 10h14M7 5l10 10M17 5 7 15M8 21l4-11 4 11M6 21h12"/>',
    ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M15 7v2M15 11v2M15 15v2"/>',
    clown: '<circle cx="12" cy="13" r="7"/><circle cx="12" cy="13.5" r="1.8"/><path d="M8.5 17c2 2 5 2 7 0M9 10.5h.5M14.5 10.5h.5M9 6.5 12 2l3 4.5M4.5 11c-2-1-2.5-3-1-4.5M19.5 11c2-1 2.5-3 1-4.5"/>',
  };

  // ---------- who gets what ----------
  // [terrain, emblem] per place; fixed spots by kind (with the Floor's own ground for stairwells and halls)
  const PLACES = {
    'hallways-1': ['stone', 'door'], goblin: ['metal', 'gear'], 'bad-llama': ['dirt', 'trailer'], scatterer: ['trash', 'roach'], troglodyte: ['swamp', 'reeds'],
    bogbricks: ['brick', 'lamp'], 'prickly-pack-alley': ['alley', 'paw'], 'serving-warrens': ['sewer', 'rat'], webbinghoods: ['webs', 'spider'], 'food-is-love': ['checker', 'pizza'],
    'hallways-2': ['cinder', 'door'], krakaren: ['forest', 'jug'], kobold: ['grate', 'bone'], arcadia: ['pixel', 'joystick'], 'downunder-desert': ['sand', 'sun'],
    'dungeon-mall': ['tiles', 'cart'], 'mind-maze': ['maze', 'brain'], 'passive-aggressive-perception': ['metal', 'eye'],
    heavensworth: ['alpine', 'mountain'], 'noir-town': ['neon', 'fedora'], 'ruined-snowtime': ['snow', 'snowflake'], 'the-necropolis': ['graves', 'tomb'],
    'hate-high': ['lockers', 'pencil'], 'most-fowl-murder': ['rubble', 'feather'], 'a-shelf-on-an-elf': ['rubble', 'crystal'], 'the-show-must-go-on': ['circus', 'tent'],
    'training-day': ['rails', 'train'], 'chartreuse-line': ['cave', 'wrench'], 'the-conga-line': ['carpet', 'balloon'], 'ghostlight-station': ['carpet', 'ghost'],
    'junkyard-jumble': ['metal', 'gear'], 'tunnels-of-tiamat': ['cave', 'egg'], 'all-revved-up': ['metal', 'megaphone'], 'fuschia-line-fever': ['neon', 'chalice'],
    'backyard-blitz': ['grass', 'leaf'], 'city-of-aculeus': ['mudbrick', 'pyramid'], 'howling-winds': ['forest', 'moon'], 'midnight-city': ['cave', 'bat'],
    'ocean-explosion': ['sea', 'mine'], 'screaming-sea': ['sea', 'ship'], 'shaft-of-despair': ['void', 'well'], 'tundra-rumble': ['snow', 'blimp'],
    'lutin-plunder': ['swamp', 'dome'], 'toxic-positivity-protocol': ['rainbow', 'rainbow'],
    // fixed spots with their own look
    borough: ['dirt', 'pig'], liminal: ['road', 'path'], clubs: ['velvet', 'star'], desperado: ['velvet', 'star'], vanq: ['gold', 'church'],
    st10: ['rails', 'train'], abyss: ['void', 'spiral'], lacuna: ['sky', 'cloud'],
  };
  const KIND = { stairs: [null, 'stairs'], safe: ['carpet', 'bed'], guild: ['planks', 'book'], reward: ['gold', 'gift'], boss: ['dirt', 'skull'], path: ['road', 'path'], club: ['velvet', 'star'], station: ['metal', 'train'], abyss: ['void', 'spiral'], fog: ['sky', 'cloud'], hood: ['stone', 'house'], quest: ['stone', 'star'], hall: [null, 'door'] };
  const GROUND = { 1: 'stone', 2: 'cinder', 3: 'rubble', 4: 'metal', 5: 'sky' };
  // One [terrain, emblem] per quarter, in the same order as QUEST_DATA.places[id].zones
  const ZONES = {
    goblin: [['metal', 'gear'], ['metal', 'crown']],
    'bad-llama': [['dirt', 'trailer']],
    scatterer: [['trash', 'roach'], ['trash', 'skull']],
    troglodyte: [['swamp', 'reeds'], ['tiles', 'dumbbell']],
    bogbricks: [['brick', 'lamp'], ['planks', 'lamp'], ['swamp', 'wave'], ['flowers', 'flower']],
    'prickly-pack-alley': [['alley', 'paw'], ['stone', 'paw'], ['tiles', 'door'], ['neon', 'cocktail']],
    'serving-warrens': [['stone', 'skull'], ['metal', 'mug'], ['dirt', 'rat'], ['sewer', 'wave']],
    webbinghoods: [['webs', 'spider'], ['market', 'market'], ['cave', 'spider'], ['swamp', 'wave']],
    'food-is-love': [['checker', 'pizza'], ['stone', 'eye'], ['carpet', 'fire']],
    krakaren: [['forest', 'jug'], ['cave', 'tentacle']],
    kobold: [['dirt', 'paw'], ['grate', 'bone']],
    arcadia: [['pixel', 'castle'], ['pixel', 'tree'], ['pixel', 'crowd'], ['pixel', 'pyramid']],
    'downunder-desert': [['sand', 'sun'], ['grass', 'tree'], ['redrock', 'fire'], ['grate', 'cage']],
    'dungeon-mall': [['tiles', 'cart'], ['checker', 'fire'], ['metal', 'door'], ['tiles', 'balloon']],
    'mind-maze': [['water', 'wave'], ['tiles', 'book'], ['swamp', 'brain'], ['road', 'path']],
    'passive-aggressive-perception': [['metal', 'eye'], ['grate', 'skull'], ['dirt', 'tent'], ['lab', 'eye']],
    heavensworth: [['alpine', 'market'], ['rubble', 'church'], ['alpine', 'feather'], ['rubble', 'skull']],
    'noir-town': [['dirt', 'rat'], ['grass', 'house'], ['neon', 'cocktail'], ['water', 'anchor']],
    'ruined-snowtime': [['brick', 'house'], ['snow', 'mountain'], ['ice', 'reeds'], ['snow', 'snowflake']],
    'the-necropolis': [['road', 'music'], ['graves', 'church'], ['graves', 'skull'], ['lab', 'lightning']],
    'hate-high': [['lockers', 'crowd'], ['tiles', 'mug'], ['lockers', 'pencil'], ['planks', 'book']],
    'most-fowl-murder': [['rubble', 'skull'], ['forest', 'house'], ['redrock', 'feather'], ['dirt', 'tent']],
    'a-shelf-on-an-elf': [['metal', 'cupcake'], ['water', 'crystal'], ['rubble', 'crystal'], ['market', 'market']],
    'the-show-must-go-on': [['brick', 'house'], ['road', 'moon'], ['circus', 'balloon'], ['circus', 'tent']],
    'training-day': [['metal', 'train'], ['metal', 'mug'], ['carpet', 'crowd'], ['tiles', 'door']],
    'chartreuse-line': [['stone', 'church'], ['cave', 'wrench'], ['metal', 'train'], ['rails', 'gear']],
    'the-conga-line': [['carpet', 'balloon'], ['carpet', 'crowd'], ['carpet', 'eye'], ['metal', 'fire']],
    'ghostlight-station': [['carpet', 'mug'], ['tiles', 'train'], ['metal', 'bat'], ['grate', 'well']],
    'junkyard-jumble': [['rails', 'train'], ['grate', 'stairs'], ['carpet', 'market'], ['metal', 'gear']],
    'tunnels-of-tiamat': [['tiles', 'market'], ['cave', 'house'], ['water', 'egg'], ['water', 'pyramid']],
    'all-revved-up': [['tiles', 'crowd'], ['carpet', 'megaphone'], ['metal', 'flask']],
    'fuschia-line-fever': [['neon', 'eye'], ['road', 'tape'], ['water', 'chalice'], ['neon', 'crown']],
    'backyard-blitz': [['grass', 'leaf'], ['sand', 'sun'], ['water', 'wave'], ['dirt', 'crown']],
    'city-of-aculeus': [['sand', 'sun'], ['sand', 'tomb'], ['mudbrick', 'market'], ['gold', 'pyramid']],
    'howling-winds': [['forest', 'moon'], ['dirt', 'tree'], ['grass', 'house'], ['dirt', 'tent']],
    'midnight-city': [['cave', 'tent'], ['cave', 'bat'], ['brick', 'house'], ['graves', 'church']],
    'ocean-explosion': [['sand', 'wave'], ['sea', 'mine'], ['planks', 'anchor'], ['water', 'leaf']],
    'screaming-sea': [['sand', 'ship'], ['planks', 'mug'], ['water', 'skull'], ['sea', 'ship']],
    'shaft-of-despair': [['redrock', 'house'], ['pudding', 'well'], ['webs', 'spider'], ['void', 'skull']],
    'tundra-rumble': [['snow', 'house'], ['sky', 'blimp'], ['snow', 'mountain'], ['snow', 'snowflake']],
    'lutin-plunder': [['swamp', 'house'], ['swamp', 'reeds'], ['gold', 'crown'], ['stone', 'dome']],
    'toxic-positivity-protocol': [['stone', 'music'], ['sky', 'lightning'], ['sky', 'cloud'], ['rainbow', 'castle']],
  };
  // The four Fifth Floor quadrants
  const QUADS = { Land: ['grass', 'leaf'], Air: ['sky', 'cloud'], Sea: ['sea', 'wave'], Subterranean: ['cave', 'bat'] };

  const look = (t, e) => { const T = TERRAIN[t] ? t : 'stone'; return { t: T, e: EMB[e] ? e : 'house', a: TERRAIN[T][1], bg: TERRAIN[T][0] }; };
  function place(f, id, kindIcon) {
    const p = PLACES[id] || KIND[kindIcon] || [null, 'house'];
    return look(p[0] || GROUND[f] || 'stone', p[1]);
  }
  function zone(id, i, f) { const z = (ZONES[id] || [])[i]; if (z) return look(z[0], z[1]); const p = PLACES[id]; return look((p && p[0]) || GROUND[f] || 'stone', (p && p[1]) || 'house'); }
  const quad = (q) => look(...(QUADS[q] || ['stone', 'castle']));

  // ---------- defs ----------
  function defs() {
    return Object.values(TERRAIN).map((x) => x[2]).join('')
      + Object.keys(EMB).map((k) => `<symbol id="me-${k}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${EMB[k]}</g></symbol>`).join('')
      + `<linearGradient id="m-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05080B" stop-opacity=".05"/><stop offset=".6" stop-color="#05080B" stop-opacity=".12"/><stop offset="1" stop-color="#05080B" stop-opacity=".5"/></linearGradient>
      <linearGradient id="m-shade-top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05080B" stop-opacity=".82"/><stop offset=".45" stop-color="#05080B" stop-opacity=".5"/><stop offset="1" stop-color="#05080B" stop-opacity=".2"/></linearGradient>
      <radialGradient id="m-vig" cx="50%" cy="45%" r="70%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient>
      <radialGradient id="m-halo"><stop offset="0" stop-color="#FFE7A8" stop-opacity=".38"/><stop offset=".5" stop-color="#FFD36B" stop-opacity=".12"/><stop offset="1" stop-color="#FFD36B" stop-opacity="0"/></radialGradient>
      <radialGradient id="m-pit"><stop offset="0" stop-color="#000"/><stop offset=".6" stop-color="#0A0610"/><stop offset="1" stop-color="#3A1020" stop-opacity="0"/></radialGradient>
      <linearGradient id="m-iris" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7FD3FF"/><stop offset=".35" stop-color="#D63AF9"/><stop offset=".65" stop-color="#F8C008"/><stop offset="1" stop-color="#3DDC84"/></linearGradient>
      <radialGradient id="m-bubble" cx="35%" cy="25%" r="80%"><stop offset="0" stop-color="#9FE3FF" stop-opacity=".16"/><stop offset=".6" stop-color="#43C6F7" stop-opacity=".04"/><stop offset="1" stop-color="#D63AF9" stop-opacity=".1"/></radialGradient>
      <linearGradient id="m-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A1530"/><stop offset=".6" stop-color="#4A2A3A"/><stop offset="1" stop-color="#8A4A2E"/></linearGradient>
      <filter id="m-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>` + backdropDefs();
  }

  const emblem = (k, x, y, s, color, cls) => `<use href="#me-${EMB[k] ? k : 'house'}" x="${x}" y="${y}" width="${s}" height="${s}" class="${cls || ''}" style="color:${color}"/>`;

  // ---------- Floor backdrops ----------
  // The ground under everything, then a vignette
  function ground(f, W, H, opacity, t) {
    const g = t || GROUND[f] || 'stone';
    return `<rect class="m-ground" width="${W}" height="${H}" fill="url(#t-${g})" opacity="${opacity == null ? 0.6 : opacity}"/>`;
  }
  const vignette = (W, H) => `<rect class="m-vig" width="${W}" height="${H}" fill="url(#m-vig)" pointer-events="none"/>`;
  // A dungeon corridor between two rooms: walls, floor, glowing lichen (Atlas pp.10, 17)
  function corridor(x1, y1, x2, y2, color, T) {
    const w = T ? 26 : 30;
    return `<g class="m-cor"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#05080B" stroke-width="${w + 10}" stroke-linecap="square"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2A3440" stroke-width="${w}" stroke-linecap="square"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${w + 4}" stroke-opacity=".16" stroke-dasharray="2 9" stroke-linecap="round"/>
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="3" stroke-opacity=".55" stroke-dasharray="1 13" stroke-linecap="round"/></g>`;
  }
  // A cracked avenue between the Over City's districts and the liminal hub
  function road(x1, y1, x2, y2, T) {
    const w = T ? 20 : 26;
    return `<g class="m-road"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#0C0E11" stroke-width="${w + 6}" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#23262B" stroke-width="${w}" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7A6A3A" stroke-width="2" stroke-dasharray="10 12" stroke-opacity=".7"/></g>`;
  }
  // The Over City's broken skyline along the top (dusk sky, ruined towers, a smoke column)
  function skyline(W, h) {
    const pts = []; let x = 0; let i = 0;
    const shapes = [[34, 0.55], [18, 0.85], [44, 0.4], [22, 0.95], [30, 0.6], [16, 0.75], [50, 0.35], [26, 0.9], [20, 0.5], [38, 0.7]];
    while (x < W) { const [w, hh] = shapes[i % shapes.length]; const top = h - h * hh * 0.9; pts.push(`L${x} ${top}L${x + w * 0.3} ${top - (i % 3 === 0 ? 8 : 0)}L${x + w * 0.55} ${top + 4}L${x + w} ${top}`); x += w + 6; pts.push(`L${x - 6} ${h}L${x} ${h}`); i++; }
    return `<g class="m-sky"><rect width="${W}" height="${h}" fill="url(#m-dusk)" opacity=".55"/><path d="M0 ${h}${pts.join('')}L${W} ${h}Z" fill="#0B0D12"/>
      <path d="M${W * 0.78} ${h - 30}c-8-14 10-18 2-34s14-16 6-30" fill="none" stroke="#3A3A44" stroke-width="10" stroke-linecap="round" opacity=".55" filter="url(#m-soft)"/>
      ${[0.12, 0.31, 0.47, 0.66, 0.9].map((p, k) => `<path d="M${W * p} ${18 + (k % 2) * 10}l6 4 6-4" fill="none" stroke="#C9C2D8" stroke-width="1.6" opacity=".55"/>`).join('')}</g>`;
  }
  // Iron Tangle track: tunnel bed, glow and ties under the colored line (Core p.428)
  function track(pts, color) {
    const p = pts.map((q) => q.join(',')).join(' ');
    return `<g class="m-track"><polyline points="${p}" fill="none" stroke="#05070A" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${p}" fill="none" stroke="${color}" stroke-width="24" stroke-opacity=".12" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${p}" fill="none" stroke="#4A4436" stroke-width="18" stroke-dasharray="3 7" stroke-linejoin="round"/></g>`;
  }
  // A little train on a line, pointing along it
  function train(pts, color, at) {
    if (!pts || pts.length < 2) return '';
    const seg = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
    let want = tot * (at == null ? 0.25 : at); let i = 0; while (i < seg.length - 1 && want > seg[i]) { want -= seg[i]; i++; }
    const [ax, ay] = pts[i]; const [bx, by] = pts[i + 1]; const t = seg[i] ? want / seg[i] : 0;
    const x = ax + (bx - ax) * t; const y = ay + (by - ay) * t; const ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    return `<g class="m-train" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})" pointer-events="none"><rect x="-24" y="-8" width="48" height="16" rx="5" fill="${color}" stroke="#05070A" stroke-width="2"/><rect x="-19" y="-4" width="7" height="6" rx="1" fill="#0B0F14"/><rect x="-9" y="-4" width="7" height="6" rx="1" fill="#0B0F14"/><rect x="1" y="-4" width="7" height="6" rx="1" fill="#0B0F14"/><rect x="12" y="-4" width="8" height="6" rx="1.5" fill="#FFF3C4" opacity=".9"/><path d="M24 0l14 -6v12z" fill="#FFF3C4" opacity=".18"/></g>`;
  }
  const halo = (x, y, r) => `<circle class="m-halo" cx="${x}" cy="${y}" r="${r}" fill="url(#m-halo)" pointer-events="none"/>`;
  // The Abyss: a hole with no bottom (Core p.429)
  const pit = (x, y, r) => `<g class="m-pit" pointer-events="none"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#m-pit)"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="none" stroke="#FF5A4F" stroke-opacity=".25" stroke-width="2" stroke-dasharray="3 6"/></g>`;
  // Floating bubbles out in the Lacuna's fog
  function lacuna(W, y, h) {
    const b = [[0.08, 0.5, 14], [0.2, 0.2, 9], [0.86, 0.45, 16], [0.94, 0.15, 8], [0.72, 0.8, 7], [0.3, 0.85, 6]];
    return `<g class="m-lacuna" pointer-events="none"><rect x="0" y="${y}" width="${W}" height="${h}" fill="#9AA8B8" opacity=".05"/>${[0.2, 0.5, 0.8].map((p) => `<ellipse cx="${W * p}" cy="${y + h * 0.6}" rx="${W * 0.22}" ry="${h * 0.3}" fill="#9AA8B8" opacity=".07" filter="url(#m-soft)"/>`).join('')}
      ${b.map(([px, py, r]) => `<circle cx="${W * px}" cy="${y + h * py}" r="${r}" fill="url(#m-bubble)" stroke="url(#m-iris)" stroke-width="1.2" opacity=".7"/>`).join('')}</g>`;
  }

  // ---------- hud-v51: the House themes' paths and backdrops ----------
  // The way between two squares, drawn to suit the theme (corridor is the Tutorial Floors' look)
  function link(kind, x1, y1, x2, y2, color, T) {
    const L = (w, c, o, extra) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}"${o != null ? ` stroke-opacity="${o}"` : ''} stroke-linecap="round"${extra || ''}/>`;
    const w = T ? 22 : 26;
    switch (kind) {
      case 'snow': return `<g class="m-path m-p-snow">${L(w + 8, '#0B1118')}${L(w, '#3D5066')}${L(w - 8, '#8FA6BC', 0.35)}${L(3, '#E8F2FA', 0.6, ' stroke-dasharray="2 10"')}</g>`;
      case 'trail': return `<g class="m-path m-p-trail">${L(w + 6, '#120F0B')}${L(w - 4, '#5A4630')}${L(2, '#C9A26B', 0.6, ' stroke-dasharray="6 8"')}</g>`;
      case 'mall': return `<g class="m-path m-p-mall">${L(w + 8, '#0B0D10')}${L(w + 2, '#3E464F')}${L(w - 10, '#59636E', 0.6)}${L(6, color, 0.35, ' stroke-dasharray="1 22"')}</g>`;
      case 'gravel': return `<g class="m-path m-p-gravel">${L(w + 10, '#0A1A0E')}${L(w, '#6A6250')}${L(w - 6, '#857B63', 0.5, ' stroke-dasharray="1 4"')}</g>`;
      case 'dirt': return `<g class="m-path m-p-dirt">${L(w + 6, '#0F0C08')}${L(w, '#4A3A26')}${L(w - 10, '#2E2418', 0.7)}${L(w - 14, '#4A3A26')}</g>`;
      case 'boardwalk': return `<g class="m-path m-p-board">${L(w + 6, '#120B08')}${L(w, '#5E4024')}${L(w, '#3A2616', 1, ' stroke-dasharray="2 6" stroke-linecap="butt"')}${L(4, color, 0.55, ' stroke-dasharray="1 14"')}</g>`;
      default: return corridor(x1, y1, x2, y2, color, T);
    }
  }
  // Deterministic scatter so a backdrop looks the same on every redraw
  const scatter = (n, W, H, seed) => { const out = []; let s = seed || 7; for (let i = 0; i < n; i++) { s = (s * 9301 + 49297) % 233280; const a = s / 233280; s = (s * 9301 + 49297) % 233280; const b = s / 233280; out.push([a * W, b * H, i]); } return out; };
  // The theme's scenery behind the rooms. opts.glow: [x, y] of the Boss room (the mall's meteor, for one)
  function backdrop(kind, W, H, T, opts) {
    const o = opts || {}; let g = '';
    if (kind === 'snow') {
      g += `<rect width="${W}" height="${H * 0.3}" fill="url(#m-aurora)" opacity=".5"/>`;
      g += scatter(T ? 60 : 110, W, H, 11).map(([x, y, i]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${1 + (i % 3) * 0.6}" fill="#E8F2FA" opacity="${0.25 + (i % 4) * 0.1}"/>`).join('');
      for (let x = -10, i = 0; x < W + 20; x += T ? 26 : 34, i++) { const h = 30 + (i % 3) * 14; g += `<path d="M${x} ${H}l${h * 0.4} ${-h}l${h * 0.4} ${h}z" fill="#0E1A14" opacity=".75"/>`; }
    } else if (kind === 'mountain') {
      // One big peak behind the map, its snowcap behind the Summit at the top, with lower ridges and the tree line
      g += `<path d="M${-W * 0.15} ${H}L${W * 0.5} ${H * 0.02}L${W * 1.15} ${H}z" fill="#2E3540"/><path d="M${W * 0.5} ${H * 0.02}L${W * 0.62} ${H * 0.3}L${W * 0.56} ${H * 0.52}L${W * 0.7} ${H * 0.8}" fill="none" stroke="#3E4756" stroke-width="3"/>`;
      g += `<path d="M${-W * 0.2} ${H}L${W * 0.12} ${H * 0.42}L${W * 0.42} ${H}zM${W * 0.58} ${H}L${W * 0.9} ${H * 0.4}L${W * 1.2} ${H}z" fill="#262C35"/>`;
      g += `<path d="M${W * 0.33} ${H * 0.33}L${W * 0.5} ${H * 0.02}L${W * 0.67} ${H * 0.33}l-${W * 0.05} -${H * 0.04}l-${W * 0.04} ${H * 0.05}l-${W * 0.04} -${H * 0.06}l-${W * 0.04} ${H * 0.05}l-${W * 0.04} -${H * 0.04}z" fill="#DCEAF7" opacity=".62"/>`;
      g += [0.36, 0.6].map((p) => `<ellipse cx="${W * (p + 0.1)}" cy="${H * p}" rx="${W * 0.4}" ry="${H * 0.025}" fill="#DCEAF7" opacity=".1" filter="url(#m-soft)"/>`).join('');
      for (let x = -10, i = 0; x < W + 20; x += T ? 22 : 28, i++) { const h = 24 + (i % 3) * 10; g += `<path d="M${x} ${H}l${h * 0.35} ${-h}l${h * 0.35} ${h}z" fill="#10221A" opacity=".8"/>`; }
    } else if (kind === 'mall') {
      for (let x = 0; x < W; x += T ? 60 : 80) g += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#7FD3FF" stroke-opacity=".05" stroke-width="2"/>`;
      for (let y = 0; y < H; y += T ? 60 : 80) g += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#7FD3FF" stroke-opacity=".05" stroke-width="2"/>`;
      if (o.glow) g += `<circle cx="${o.glow[0]}" cy="${o.glow[1]}" r="${T ? 120 : 170}" fill="url(#m-meteor)"/>`;
    } else if (kind === 'maze') {
      const step = T ? 24 : 30; let d = '';
      for (let y = step / 2, r = 0; y < H; y += step, r++) for (let x = step / 2, c = 0; x < W; x += step, c++) { const k = (r * 7 + c * 13 + r * c) % 5; d += k === 0 ? `M${x} ${y}h${step}` : k === 1 ? `M${x} ${y}v${step}` : k === 2 ? `M${x} ${y}h${step / 2}v${step / 2}` : ''; }
      g += `<path d="${d}" fill="none" stroke="#0A1A0E" stroke-width="${T ? 5 : 6}" stroke-linecap="square" opacity=".75"/>`;
    } else if (kind === 'junk') {
      const pile = (x, base, w, h, flip) => `<path d="M${x} ${base}q${w * 0.2} ${flip ? h : -h} ${w * 0.45} ${flip ? h * 0.6 : -h * 0.6}t${w * 0.55} ${flip ? -h * 0.6 : h * 0.6}z" fill="#14110C" opacity=".85"/>`;
      for (let x = -20, i = 0; x < W; x += T ? 70 : 90, i++) { g += pile(x, H, T ? 90 : 120, 40 + (i % 3) * 18); g += pile(x + 30, 0, T ? 80 : 110, 26 + (i % 2) * 14, true); }
      g += `<g opacity=".35" stroke="#0A0806" stroke-width="5" fill="none"><path d="M${W * 0.82} ${H}V${H * 0.08}h-${W * 0.22}M${W * 0.6} ${H * 0.08}v${H * 0.1}"/></g><circle cx="${W * 0.6}" cy="${H * 0.2}" r="10" fill="#0A0806" opacity=".35"/>`;
      g += scatter(T ? 40 : 70, W, H, 5).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.3" fill="#0A0806" opacity=".55"/>`).join('');
    } else if (kind === 'carnival') {
      const wx = W * 0.12; const wy = T ? 70 : 90; const wr = T ? 60 : 80;
      g += `<g opacity=".18" stroke="#FFD36B" stroke-width="3" fill="none"><circle cx="${wx}" cy="${wy}" r="${wr}"/>${[0, 30, 60, 90, 120, 150].map((a) => `<line x1="${wx + wr * Math.cos(a * Math.PI / 180)}" y1="${wy + wr * Math.sin(a * Math.PI / 180)}" x2="${wx - wr * Math.cos(a * Math.PI / 180)}" y2="${wy - wr * Math.sin(a * Math.PI / 180)}"/>`).join('')}</g>`;
      const bulbs = ['#FF5A4F', '#F2C94C', '#43C6F7', '#3DDC84', '#D63AF9'];
      [0.06, 0.52, 0.94].forEach((p, k) => {
        const y0 = H * p; let d = `M0 ${y0}`; const span = W / 4;
        for (let i = 0; i < 4; i++) d += `Q${span * i + span / 2} ${y0 + 26} ${span * (i + 1)} ${y0}`;
        g += `<path d="${d}" fill="none" stroke="#2A2018" stroke-width="2" opacity=".8"/>`;
        for (let i = 0; i < 4; i++) for (let j = 1; j < 6; j++) { const t = j / 6; const x = span * i + span * t; const y = y0 + 2 * (1 - t) * t * 26; g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${bulbs[(i * 5 + j + k) % 5]}" opacity=".55"/>`; }
      });
    }
    return g ? `<g class="m-backdrop m-bd-${kind}" pointer-events="none">${g}</g>` : '';
  }
  const backdropDefs = () => `<linearGradient id="m-aurora" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3DDC84" stop-opacity="0"/><stop offset=".35" stop-color="#3DDC84" stop-opacity=".5"/><stop offset=".6" stop-color="#43C6F7" stop-opacity=".45"/><stop offset="1" stop-color="#D63AF9" stop-opacity="0"/></linearGradient>
      <radialGradient id="m-meteor"><stop offset="0" stop-color="#7FE3A0" stop-opacity=".45"/><stop offset=".45" stop-color="#3DDC84" stop-opacity=".14"/><stop offset="1" stop-color="#3DDC84" stop-opacity="0"/></radialGradient>`;

  root.GMMapArt = { defs, place, zone, quad, emblem, ground, vignette, corridor, road, skyline, track, train, halo, pit, lacuna, link, backdrop, TERRAIN, EMB, PLACES, ZONES, GROUND };
})(typeof window !== 'undefined' ? window : globalThis);
