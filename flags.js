// F1 Drive — flags: every country (ISO code, name, emoji), a painter that draws real flags on a canvas (no font needed: the core F1 nations are drawn
// from their designs; any other country uses the phone's flag emoji, and a plain banded flag with its code if the phone has no colour emoji).
(() => {
'use strict';
const COUNTRIES = [["AF", "Afghanistan"], ["AL", "Albania"], ["DZ", "Algeria"], ["AS", "American Samoa"], ["AD", "Andorra"], ["AO", "Angola"], ["AI", "Anguilla"], ["AQ", "Antarctica"], ["AG", "Antigua and Barbuda"], ["AR", "Argentina"], ["AM", "Armenia"], ["AW", "Aruba"], ["AU", "Australia"], ["AT", "Austria"], ["AZ", "Azerbaijan"], ["BS", "Bahamas"], ["BH", "Bahrain"], ["BD", "Bangladesh"], ["BB", "Barbados"], ["BY", "Belarus"], ["BE", "Belgium"], ["BZ", "Belize"], ["BJ", "Benin"], ["BM", "Bermuda"], ["BT", "Bhutan"], ["BO", "Bolivia"], ["BQ", "Bonaire, Sint Eustatius and Saba"], ["BA", "Bosnia and Herzegovina"], ["BW", "Botswana"], ["BV", "Bouvet Island"], ["BR", "Brazil"], ["IO", "British Indian Ocean Territory"], ["BN", "Brunei"], ["BG", "Bulgaria"], ["BF", "Burkina Faso"], ["BI", "Burundi"], ["KH", "Cambodia"], ["CM", "Cameroon"], ["CA", "Canada"], ["CV", "Cape Verde"], ["KY", "Cayman Islands"], ["CF", "Central African Republic"], ["TD", "Chad"], ["CL", "Chile"], ["CN", "China"], ["CX", "Christmas Island"], ["CC", "Cocos (Keeling) Islands"], ["CO", "Colombia"], ["KM", "Comoros"], ["CG", "Congo"], ["CK", "Cook Islands"], ["CR", "Costa Rica"], ["HR", "Croatia"], ["CU", "Cuba"], ["CW", "Curaçao"], ["CY", "Cyprus"], ["CZ", "Czechia"], ["CI", "Côte d'Ivoire"], ["CD", "DR Congo"], ["DK", "Denmark"], ["DJ", "Djibouti"], ["DM", "Dominica"], ["DO", "Dominican Republic"], ["EC", "Ecuador"], ["EG", "Egypt"], ["SV", "El Salvador"], ["GQ", "Equatorial Guinea"], ["ER", "Eritrea"], ["EE", "Estonia"], ["SZ", "Eswatini"], ["ET", "Ethiopia"], ["FK", "Falkland Islands (Malvinas)"], ["FO", "Faroe Islands"], ["FJ", "Fiji"], ["FI", "Finland"], ["FR", "France"], ["GF", "French Guiana"], ["PF", "French Polynesia"], ["TF", "French Southern Territories"], ["GA", "Gabon"], ["GM", "Gambia"], ["GE", "Georgia"], ["DE", "Germany"], ["GH", "Ghana"], ["GI", "Gibraltar"], ["GB", "Great Britain"], ["GR", "Greece"], ["GL", "Greenland"], ["GD", "Grenada"], ["GP", "Guadeloupe"], ["GU", "Guam"], ["GT", "Guatemala"], ["GG", "Guernsey"], ["GN", "Guinea"], ["GW", "Guinea-Bissau"], ["GY", "Guyana"], ["HT", "Haiti"], ["HM", "Heard Island and McDonald Islands"], ["HN", "Honduras"], ["HK", "Hong Kong"], ["HU", "Hungary"], ["IS", "Iceland"], ["IN", "India"], ["ID", "Indonesia"], ["IR", "Iran"], ["IQ", "Iraq"], ["IE", "Ireland"], ["IM", "Isle of Man"], ["IL", "Israel"], ["IT", "Italy"], ["JM", "Jamaica"], ["JP", "Japan"], ["JE", "Jersey"], ["JO", "Jordan"], ["KZ", "Kazakhstan"], ["KE", "Kenya"], ["KI", "Kiribati"], ["KW", "Kuwait"], ["KG", "Kyrgyzstan"], ["LA", "Laos"], ["LV", "Latvia"], ["LB", "Lebanon"], ["LS", "Lesotho"], ["LR", "Liberia"], ["LY", "Libya"], ["LI", "Liechtenstein"], ["LT", "Lithuania"], ["LU", "Luxembourg"], ["MO", "Macau"], ["MG", "Madagascar"], ["MW", "Malawi"], ["MY", "Malaysia"], ["MV", "Maldives"], ["ML", "Mali"], ["MT", "Malta"], ["MH", "Marshall Islands"], ["MQ", "Martinique"], ["MR", "Mauritania"], ["MU", "Mauritius"], ["YT", "Mayotte"], ["MX", "Mexico"], ["FM", "Micronesia"], ["MD", "Moldova"], ["MC", "Monaco"], ["MN", "Mongolia"], ["ME", "Montenegro"], ["MS", "Montserrat"], ["MA", "Morocco"], ["MZ", "Mozambique"], ["MM", "Myanmar"], ["NA", "Namibia"], ["NR", "Nauru"], ["NP", "Nepal"], ["NL", "Netherlands"], ["NC", "New Caledonia"], ["NZ", "New Zealand"], ["NI", "Nicaragua"], ["NE", "Niger"], ["NG", "Nigeria"], ["NU", "Niue"], ["NF", "Norfolk Island"], ["KP", "North Korea"], ["MK", "North Macedonia"], ["MP", "Northern Mariana Islands"], ["NO", "Norway"], ["OM", "Oman"], ["PK", "Pakistan"], ["PW", "Palau"], ["PS", "Palestine"], ["PA", "Panama"], ["PG", "Papua New Guinea"], ["PY", "Paraguay"], ["PE", "Peru"], ["PH", "Philippines"], ["PN", "Pitcairn"], ["PL", "Poland"], ["PT", "Portugal"], ["PR", "Puerto Rico"], ["QA", "Qatar"], ["RO", "Romania"], ["RU", "Russia"], ["RW", "Rwanda"], ["RE", "Réunion"], ["BL", "Saint Barthélemy"], ["SH", "Saint Helena, Ascension and Tristan da Cunha"], ["MF", "Saint Martin (French part)"], ["PM", "Saint Pierre and Miquelon"], ["WS", "Samoa"], ["SM", "San Marino"], ["ST", "Sao Tome and Principe"], ["SA", "Saudi Arabia"], ["SN", "Senegal"], ["RS", "Serbia"], ["SC", "Seychelles"], ["SL", "Sierra Leone"], ["SG", "Singapore"], ["SX", "Sint Maarten (Dutch part)"], ["SK", "Slovakia"], ["SI", "Slovenia"], ["SB", "Solomon Islands"], ["SO", "Somalia"], ["ZA", "South Africa"], ["GS", "South Georgia and the South Sandwich Islands"], ["KR", "South Korea"], ["SS", "South Sudan"], ["ES", "Spain"], ["LK", "Sri Lanka"], ["KN", "St Kitts & Nevis"], ["LC", "St Lucia"], ["VC", "St Vincent"], ["SD", "Sudan"], ["SR", "Suriname"], ["SJ", "Svalbard and Jan Mayen"], ["SE", "Sweden"], ["CH", "Switzerland"], ["SY", "Syria"], ["TW", "Taiwan"], ["TJ", "Tajikistan"], ["TZ", "Tanzania"], ["TH", "Thailand"], ["TL", "Timor-Leste"], ["TG", "Togo"], ["TK", "Tokelau"], ["TO", "Tonga"], ["TT", "Trinidad and Tobago"], ["TN", "Tunisia"], ["TM", "Turkmenistan"], ["TC", "Turks and Caicos Islands"], ["TV", "Tuvalu"], ["TR", "Türkiye"], ["UG", "Uganda"], ["UA", "Ukraine"], ["AE", "United Arab Emirates"], ["US", "United States"], ["UM", "United States Minor Outlying Islands"], ["UY", "Uruguay"], ["UZ", "Uzbekistan"], ["VU", "Vanuatu"], ["VA", "Vatican City"], ["VE", "Venezuela"], ["VN", "Vietnam"], ["VG", "Virgin Islands, British"], ["VI", "Virgin Islands, U.S."], ["WF", "Wallis and Futuna"], ["EH", "Western Sahara"], ["YE", "Yemen"], ["ZM", "Zambia"], ["ZW", "Zimbabwe"], ["AX", "Åland Islands"]];
const NAME = {}; COUNTRIES.forEach(([c, n]) => { NAME[c] = n; });
const emoji = c => !c || c.length !== 2 ? '🏁' : String.fromCodePoint(...[...c.toUpperCase()].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65));
// drivers' nationalities (2026 grid)
const DRIVER_NAT = { NOR: 'GB', PIA: 'AU', LEC: 'MC', HAM: 'GB', VER: 'NL', HAD: 'FR', RUS: 'GB', ANT: 'IT', ALO: 'ES', STR: 'CA', GAS: 'FR', COL: 'AR', SAI: 'ES', ALB: 'TH',
  LAW: 'NZ', LIN: 'GB', OCO: 'FR', BEA: 'GB', HUL: 'DE', BOR: 'BR', PER: 'MX', BOT: 'FI' };
// host country of every built-in circuit (the track data names some by city / region)
const TRACK_NAT = { 'au-1953': 'AU', 'cn-2004': 'CN', 'jp-1962': 'JP', 'bh-2002': 'BH', 'sa-2021': 'SA', 'us-2022': 'US', 'ca-1978': 'CA', 'mc-1929': 'MC', 'es-1991': 'ES', 'at-1969': 'AT',
  'gb-1948': 'GB', 'be-1925': 'BE', 'hu-1986': 'HU', 'nl-1948': 'NL', 'it-1922': 'IT', 'es-2026': 'ES', 'az-2016': 'AZ', 'sg-2008': 'SG', 'us-2012': 'US', 'mx-1962': 'MX', 'br-1940': 'BR',
  'us-2023': 'US', 'qa-2004': 'QA', 'ae-2009': 'AE', 'it-1953': 'IT', 'my-1999': 'MY', 'tr-2005': 'TR', 'de-1932': 'DE', 'de-1927': 'DE', 'pt-2008': 'PT', 'fr-1969': 'FR', 'it-1914': 'IT',
  'za-1961': 'ZA', 'us-1956': 'US', 'ar-1952': 'AR', 'br-1977': 'BR', 'fr-1960': 'FR', 'pt-1972': 'PT', 'ru-2014': 'RU', 'us-1909': 'US',
  'in-2011': 'IN', 'kr-2010': 'KR', 'jp-1965': 'JP', 'gb-1931': 'GB', 'es-1985': 'ES', 'ca-1961': 'CA', 'jp-1990': 'JP', 'se-1968': 'SE', 'fr-1972': 'FR', 'de-1994': 'DE', 'il-2026': 'IL', /* s30i */ 'us-1975': 'US', 'au-1985': 'AU', 'us-1982': 'US', 'fr-1926': 'FR', 'be-1963': 'BE', 'es-1967': 'ES', 'us-1981': 'US', 'us-1989': 'US', 'es-1933': 'ES', 'be-1971': 'BE', 'ca-1964': 'CA', 'ma-1957': 'MA', 'pt-1950': 'PT', 'fr-1950': 'FR', 'it-1924': 'IT', 'us-1957': 'US', 'at-1957': 'AT', 'us-1984': 'US', 'es-1946': 'ES', 'th-2028': 'TH', 'es-2008': 'ES', 'fr-1965': 'FR', 'us-1950': 'US', 'fr-1958': 'FR', 'za-1959': 'ZA', 'gb-1954': 'GB', 'de-1921': 'DE', 'gb-1926': 'GB', 'ch-1931': 'CH', 'pt-1954': 'PT' }; /* s30a */ /* s30b */
function trackNat(def) { if (!def) return ''; if (def.nat) return def.nat; if (TRACK_NAT[def.id]) return TRACK_NAT[def.id]; return ''; }

// ---------- painter ----------
const tri = (g, pts, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
const star = (g, cx, cy, r, col, n = 5, rot = -Math.PI / 2) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r * 0.42 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill(); };
const disc = (g, cx, cy, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); };
const H = (cols, ws) => (g, w, h) => { const t = (ws || cols.map(() => 1)).reduce((a, b) => a + b, 0); let y = 0; cols.forEach((c, k) => { const hh = h * (ws ? ws[k] : 1) / t; g.fillStyle = c; g.fillRect(0, y, w, hh + 0.6); y += hh; }); };
const Vt = (cols, ws) => (g, w, h) => { const t = (ws || cols.map(() => 1)).reduce((a, b) => a + b, 0); let x = 0; cols.forEach((c, k) => { const ww = w * (ws ? ws[k] : 1) / t; g.fillStyle = c; g.fillRect(x, 0, ww + 0.6, h); x += ww; }); };
const nordic = (bg, c1, c2) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); const u = h / 8; g.fillStyle = c1; g.fillRect(0, h / 2 - u * 1.25, w, u * 2.5); g.fillRect(w * 0.3 - u * 1.25, 0, u * 2.5, h); if (c2) { g.fillStyle = c2; g.fillRect(0, h / 2 - u * 0.6, w, u * 1.2); g.fillRect(w * 0.3 - u * 0.6, 0, u * 1.2, h); } };
function unionJack(g, w, h) {
  g.fillStyle = '#012169'; g.fillRect(0, 0, w, h);
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.strokeStyle = '#fff'; g.lineWidth = h * 0.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  g.strokeStyle = '#C8102E'; g.lineWidth = h * 0.07; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  g.restore();
  g.fillStyle = '#fff'; g.fillRect(w / 2 - h * 0.17, 0, h * 0.34, h); g.fillRect(0, h / 2 - h * 0.17, w, h * 0.34);
  g.fillStyle = '#C8102E'; g.fillRect(w / 2 - h * 0.1, 0, h * 0.2, h); g.fillRect(0, h / 2 - h * 0.1, w, h * 0.2);
}
const canton = (g, w, h, cw, ch, fn) => { g.save(); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); fn(g, cw, ch); g.restore(); };
const serrated = (left, right, frac, n) => (g, w, h) => { g.fillStyle = right; g.fillRect(0, 0, w, h); g.fillStyle = left; g.beginPath(); g.moveTo(0, 0); const x0 = w * frac, d = w * 0.09, s = h / n;
  g.lineTo(x0, 0); for (let i = 0; i < n; i++) { g.lineTo(x0 + d, s * (i + 0.5)); g.lineTo(x0, s * (i + 1)); } g.lineTo(0, h); g.closePath(); g.fill(); };
const crescent = (g, cx, cy, r, col, bg, off = 0.25) => { disc(g, cx, cy, r, col); disc(g, cx + r * off, cy, r * 0.8, bg); };
const SPEC = {
  GB: unionJack,
  AU: (g, w, h) => { g.fillStyle = '#012169'; g.fillRect(0, 0, w, h); canton(g, w, h, w / 2, h / 2, unionJack); star(g, w * 0.25, h * 0.75, h * 0.12, '#fff', 7); [[0.75, 0.78], [0.62, 0.45], [0.75, 0.2], [0.87, 0.4]].forEach(([x, y]) => star(g, w * x, h * y, h * 0.06, '#fff', 7)); },
  NZ: (g, w, h) => { g.fillStyle = '#012169'; g.fillRect(0, 0, w, h); canton(g, w, h, w / 2, h / 2, unionJack); [[0.75, 0.78], [0.64, 0.45], [0.75, 0.22], [0.86, 0.4]].forEach(([x, y]) => { star(g, w * x, h * y, h * 0.085, '#fff'); star(g, w * x, h * y, h * 0.06, '#C8102E'); }); },
  MC: H(['#CE1126', '#fff']), ID: H(['#CE1126', '#fff']), PL: H(['#fff', '#DC143C']),
  NL: H(['#AE1C28', '#fff', '#21468B']), LU: H(['#ED2939', '#fff', '#00A1DE']),
  FR: Vt(['#002395', '#fff', '#ED2939']), IT: Vt(['#009246', '#fff', '#CE2B37']), IE: Vt(['#169B62', '#fff', '#FF883E']), BE: Vt(['#000', '#FAE042', '#ED2939']),
  RO: Vt(['#002B7F', '#FCD116', '#CE1126']), NG: Vt(['#008751', '#fff', '#008751']),
  DE: H(['#000', '#DD0000', '#FFCE00']), AT: H(['#ED2939', '#fff', '#ED2939']), HU: H(['#CE2939', '#fff', '#477050']), RU: H(['#fff', '#0039A6', '#D52B1E']), UA: H(['#0057B7', '#FFD700']),
  EE: H(['#0072CE', '#000', '#fff']), LT: H(['#FDB913', '#006A44', '#C1272D']), BG: H(['#fff', '#00966E', '#D62612']), AM: H(['#D90012', '#0033A0', '#F2A800']), CO: H(['#FCD116', '#003893', '#CE1126'], [2, 1, 1]),
  ES: (g, w, h) => { H(['#AA151B', '#F1BF00', '#AA151B'], [1, 2, 1])(g, w, h); g.fillStyle = '#AA151B'; g.fillRect(w * 0.26, h * 0.36, w * 0.09, h * 0.28); },
  CA: (g, w, h) => { Vt(['#D80621', '#fff', '#D80621'], [1, 2, 1])(g, w, h); const cx = w / 2, cy = h / 2, s = h * 0.32; tri(g, [cx, cy - s, cx + s * 0.25, cy - s * 0.45, cx + s * 0.75, cy - s * 0.6, cx + s * 0.6, cy - s * 0.05, cx + s * 0.9, cy + s * 0.1, cx + s * 0.55, cy + s * 0.45, cx + s * 0.1, cy + s * 0.4, cx + s * 0.08, cy + s, cx - s * 0.08, cy + s, cx - s * 0.1, cy + s * 0.4, cx - s * 0.55, cy + s * 0.45, cx - s * 0.9, cy + s * 0.1, cx - s * 0.6, cy - s * 0.05, cx - s * 0.75, cy - s * 0.6, cx - s * 0.25, cy - s * 0.45], '#D80621'); },
  AR: (g, w, h) => { H(['#74ACDF', '#fff', '#74ACDF'])(g, w, h); disc(g, w / 2, h / 2, h * 0.11, '#F6B40E'); },
  TH: H(['#A51931', '#F4F5F8', '#2D2A4A', '#F4F5F8', '#A51931'], [1, 1, 2, 1, 1]),
  BR: (g, w, h) => { g.fillStyle = '#009C3B'; g.fillRect(0, 0, w, h); tri(g, [w / 2, h * 0.1, w * 0.92, h / 2, w / 2, h * 0.9, w * 0.08, h / 2], '#FFDF00'); disc(g, w / 2, h / 2, h * 0.23, '#002776'); g.strokeStyle = '#fff'; g.lineWidth = h * 0.04; g.beginPath(); g.arc(w / 2 - h * 0.02, h * 0.95, h * 0.5, -2.1, -1.0); g.stroke(); },
  MX: (g, w, h) => { Vt(['#006847', '#fff', '#CE1126'])(g, w, h); disc(g, w / 2, h / 2, h * 0.13, '#8C5A2B'); disc(g, w / 2, h / 2, h * 0.07, '#5E8C3A'); },
  FI: nordic('#fff', '#002F6C'), SE: nordic('#006AA7', '#FECC00'), DK: nordic('#C8102E', '#fff'), NO: nordic('#BA0C2F', '#fff', '#00205B'), IS: nordic('#02529C', '#fff', '#DC1E35'),
  CN: (g, w, h) => { g.fillStyle = '#DE2910'; g.fillRect(0, 0, w, h); star(g, w * 0.17, h * 0.27, h * 0.16, '#FFDE00'); [[0.33, 0.1], [0.4, 0.2], [0.4, 0.35], [0.33, 0.45]].forEach(([x, y]) => star(g, w * x, h * y, h * 0.055, '#FFDE00')); },
  VN: (g, w, h) => { g.fillStyle = '#DA251D'; g.fillRect(0, 0, w, h); star(g, w / 2, h * 0.53, h * 0.3, '#FFFF00'); },
  JP: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); disc(g, w / 2, h / 2, h * 0.3, '#BC002D'); },
  KR: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.rotate(0.59); disc(g, 0, 0, h * 0.25, '#0047A0'); g.fillStyle = '#CD2E3A'; g.beginPath(); g.arc(0, 0, h * 0.25, Math.PI, 0); g.fill(); disc(g, -h * 0.125, 0, h * 0.125, '#CD2E3A'); disc(g, h * 0.125, 0, h * 0.125, '#0047A0'); g.restore();
    g.fillStyle = '#000'; for (const [x, y] of [[0.2, 0.25], [0.8, 0.75], [0.8, 0.25], [0.2, 0.75]]) g.fillRect(w * x - w * 0.05, h * y - h * 0.06, w * 0.1, h * 0.12); },
  BH: serrated('#fff', '#CE1126', 0.25, 5), QA: serrated('#fff', '#8A1538', 0.3, 9),
  SA: (g, w, h) => { g.fillStyle = '#006C35'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w * 0.22, h * 0.3, w * 0.56, h * 0.14); g.fillRect(w * 0.26, h * 0.64, w * 0.48, h * 0.05); },
  US: (g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#B22234'; g.fillRect(0, i * h / 13, w, h / 13 + 0.6); } g.fillStyle = '#3C3B6E'; g.fillRect(0, 0, w * 0.4, h * 7 / 13);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) disc(g, w * 0.4 * (c + 0.5) / 6, h * 7 / 13 * (r + 0.5) / 5, Math.max(0.6, h * 0.022), '#fff'); },
  AZ: (g, w, h) => { H(['#0092BC', '#E4002B', '#00AF66'])(g, w, h); crescent(g, w * 0.47, h / 2, h * 0.13, '#fff', '#E4002B', 0.25); star(g, w * 0.56, h / 2, h * 0.06, '#fff', 8); },
  SG: (g, w, h) => { H(['#EF3340', '#fff'])(g, w, h); crescent(g, w * 0.17, h * 0.25, h * 0.15, '#fff', '#EF3340', 0.3); [[0.27, 0.15], [0.23, 0.3], [0.31, 0.3], [0.25, 0.4], [0.3, 0.4]].forEach(([x, y]) => star(g, w * x, h * y, h * 0.035, '#fff')); },
  AE: (g, w, h) => { H(['#00732F', '#fff', '#000'])(g, w, h); g.fillStyle = '#FF0000'; g.fillRect(0, 0, w * 0.25, h); },
  MY: (g, w, h) => { for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#fff' : '#CC0001'; g.fillRect(0, i * h / 14, w, h / 14 + 0.6); } g.fillStyle = '#010066'; g.fillRect(0, 0, w / 2, h * 8 / 14); crescent(g, w * 0.2, h * 0.29, h * 0.17, '#FC0', '#010066', 0.3); star(g, w * 0.33, h * 0.29, h * 0.1, '#FC0', 14); },
  TR: (g, w, h) => { g.fillStyle = '#E30A17'; g.fillRect(0, 0, w, h); crescent(g, w * 0.38, h / 2, h * 0.25, '#fff', '#E30A17', 0.25); star(g, w * 0.55, h / 2, h * 0.12, '#fff', 5, Math.PI); },
  PT: (g, w, h) => { Vt(['#006600', '#FF0000'], [2, 3])(g, w, h); disc(g, w * 0.4, h / 2, h * 0.2, '#FFE000'); disc(g, w * 0.4, h / 2, h * 0.13, '#fff'); disc(g, w * 0.4, h / 2, h * 0.1, '#FF0000'); },
  ZA: (g, w, h) => { H(['#E03C31', '#fff', '#001489'])(g, w, h); g.fillStyle = '#007749'; g.fillRect(0, h * 0.38, w, h * 0.24); tri(g, [0, 0, w * 0.45, h / 2, 0, h], '#fff'); tri(g, [0, h * 0.12, w * 0.36, h / 2, 0, h * 0.88], '#FFB81C'); tri(g, [0, h * 0.2, w * 0.3, h / 2, 0, h * 0.8], '#000');
    g.fillStyle = '#007749'; g.beginPath(); g.moveTo(0, h * 0.1); g.lineTo(w * 0.42, h * 0.38); g.lineTo(w, h * 0.38); g.lineTo(w, h * 0.62); g.lineTo(w * 0.42, h * 0.62); g.lineTo(0, h * 0.9); g.lineTo(0, h * 0.72); g.lineTo(w * 0.3, h / 2); g.lineTo(0, h * 0.28); g.closePath(); g.fill(); tri(g, [0, h * 0.28, w * 0.3, h / 2, 0, h * 0.72], '#000'); },
  IL: (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#0038B8'; g.fillRect(0, h * 0.1, w, h * 0.15); g.fillRect(0, h * 0.75, w, h * 0.15); g.strokeStyle = '#0038B8'; g.lineWidth = Math.max(1, h * 0.035);
    const r = h * 0.19; for (const rot of [-Math.PI / 2, Math.PI / 2]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = rot + i * 2 * Math.PI / 3; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.stroke(); } },
  CH: (g, w, h) => { g.fillStyle = '#DA291C'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 2 - h * 0.08, h * 0.2, h * 0.16, h * 0.6); g.fillRect(w / 2 - h * 0.3, h / 2 - h * 0.08, h * 0.6, h * 0.16); },
  IN: (g, w, h) => { H(['#FF9933', '#fff', '#138808'])(g, w, h); g.strokeStyle = '#000080'; g.lineWidth = Math.max(1, h * 0.03); g.beginPath(); g.arc(w / 2, h / 2, h * 0.13, 0, 7); g.stroke(); },
  CL: (g, w, h) => { H(['#fff', '#D52B1E'])(g, w, h); g.fillStyle = '#0039A6'; g.fillRect(0, 0, w / 3, h / 2); star(g, w / 6, h / 4, h * 0.11, '#fff'); },
  GR: (g, w, h) => { for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#fff' : '#0D5EAF'; g.fillRect(0, i * h / 9, w, h / 9 + 0.6); } g.fillStyle = '#0D5EAF'; g.fillRect(0, 0, h * 5 / 9, h * 5 / 9); g.fillStyle = '#fff'; g.fillRect(h * 2 / 9, 0, h / 9, h * 5 / 9); g.fillRect(0, h * 2 / 9, h * 5 / 9, h / 9); },
  CZ: (g, w, h) => { H(['#fff', '#D7141A'])(g, w, h); tri(g, [0, 0, w / 2, h / 2, 0, h], '#11457E'); },
  EG: (g, w, h) => { H(['#CE1126', '#fff', '#000'])(g, w, h); disc(g, w / 2, h / 2, h * 0.09, '#C09300'); },
  MA: (g, w, h) => { g.fillStyle = '#C1272D'; g.fillRect(0, 0, w, h); g.strokeStyle = '#006233'; g.lineWidth = Math.max(1, h * 0.04); const r = h * 0.2; g.beginPath(); for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.stroke(); },
  KZ: (g, w, h) => { g.fillStyle = '#00AFCA'; g.fillRect(0, 0, w, h); disc(g, w / 2, h * 0.45, h * 0.16, '#FEC50C'); },
};
// colour-emoji availability (once): draw a flag emoji and look for colour
let emojiOK = null;
function hasColourEmoji() {
  if (emojiOK != null) return emojiOK;
  try { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.font = '26px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(emoji('DE'), 16, 17);
    const d = g.getImageData(0, 0, 32, 32).data; let col = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 100 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 60) col++; } emojiOK = col > 20; } catch (e) { emojiOK = false; }
  return emojiOK;
}
function draw(g, code, x, y, w, h) {
  code = (code || '').toUpperCase(); g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const f = SPEC[code];
  if (f) f(g, w, h);
  else if (code.length === 2 && hasColourEmoji()) { g.fillStyle = '#ddd'; g.fillRect(0, 0, w, h); g.font = Math.round(h * 1.32) + 'px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.scale(w / (h * 1.42), 1); g.fillText(emoji(code), (w / 2) / (w / (h * 1.42)), h * 0.56); g.restore(); }
  else { // unknown / no emoji font: chequered flag (no country) or a banded flag with the code
    if (!code) { const n = 6; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * w / n, j * h / 4, w / n + 0.6, h / 4 + 0.6); } }
    else { let s = 0; for (const ch of code) s = s * 31 + ch.charCodeAt(0); const pal = ['#C8102E', '#002868', '#009246', '#FFCE00', '#000', '#0072CE', '#F77F00']; H([pal[s % 7], '#fff', pal[(s >> 3) % 7]])(g, w, h);
      g.fillStyle = '#111'; g.font = '900 ' + Math.round(h * 0.42) + 'px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(code, w / 2, h / 2 + 1); }
  }
  g.restore();
}
const cache = {};
function canvas(code, w = 96, h = 64) { const k = code + w + 'x' + h; if (cache[k]) return cache[k]; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), code, 0, 0, w, h); return (cache[k] = c); }
// tiny inline flag for HTML (an <img> from the painted canvas, so it looks the same on every phone)
const urlCache = {};
function url(code) { code = (code || '').toUpperCase(); if (urlCache[code]) return urlCache[code]; try { return (urlCache[code] = canvas(code, 48, 32).toDataURL()); } catch (e) { return ''; } }
function img(code, cls) { if (!code) return ''; code = code.toUpperCase();
  if (hasColourEmoji()) return `<span class="flg em${cls ? ' ' + cls : ''}" title="${(NAME[code] || code).replace(/"/g, '')}">${emoji(code)}</span>`; // the phone draws its own flag: instant, no image work
  const u = url(code); return u ? `<img class="flg${cls ? ' ' + cls : ''}" src="${u}" alt="${emoji(code)}" title="${(NAME[code] || code).replace(/"/g, '')}">` : emoji(code); }
function search(q) { q = (q || '').trim().toLowerCase(); if (!q) return COUNTRIES; return COUNTRIES.filter(([c, n]) => n.toLowerCase().includes(q) || c.toLowerCase() === q); }
window.F1Flags = { COUNTRIES, NAME, emoji, draw, canvas, url, img, search, DRIVER_NAT, TRACK_NAT, trackNat, name: c => NAME[(c || '').toUpperCase()] || '' };
})();
