/* F1 Drive s25 — one shared driver database: the 22 drivers on the real 2026 grid, recent ex-F1 drivers who could still race, the 2025-26 F2 field and the best F3 prospects.
   Verified on the 2025/2026 F1, F2 and F3 Wikipedia season pages (entry lists, numbers, racing nationalities) + Wikidata birth years, 26 Oct 2026.
   Row: [code, name, nat (ISO-2), born, number, cat, 2026 F1 team id, pace, racecraft, wet, consistency, last series]
   cat: F1 = on the 2026 grid · EX = ex-F1 free agent · F2 = 2026 F2 · F2X = 2025 F2 driver now elsewhere (free agent) · F3 = 2026 F3 · F3X = ex-F3 prospect. */
(() => {
'use strict';
const ROWS = [
  ["VER", "Max Verstappen", "NL", 1997, 3, "F1", "redbull", 96, 96, 97, 93, "F1 2026 Red Bull"],
  ["HAD", "Isack Hadjar", "FR", 2004, 6, "F1", "redbull", 87, 84, 84, 84, "F1 2026 Red Bull"],
  ["NOR", "Lando Norris", "GB", 1999, 1, "F1", "mclaren", 93, 89, 89, 88, "F1 2026 McLaren"],
  ["PIA", "Oscar Piastri", "AU", 2001, 81, "F1", "mclaren", 91, 88, 85, 87, "F1 2026 McLaren"],
  ["LEC", "Charles Leclerc", "MC", 1997, 16, "F1", "ferrari", 93, 89, 87, 87, "F1 2026 Ferrari"],
  ["HAM", "Lewis Hamilton", "GB", 1985, 44, "F1", "ferrari", 90, 92, 93, 89, "F1 2026 Ferrari"],
  ["RUS", "George Russell", "GB", 1998, 63, "F1", "mercedes", 92, 88, 88, 90, "F1 2026 Mercedes"],
  ["ANT", "Kimi Antonelli", "IT", 2006, 12, "F1", "mercedes", 93, 88, 88, 89, "F1 2026 Mercedes"],
  ["ALO", "Fernando Alonso", "ES", 1981, 14, "F1", "aston", 87, 93, 91, 89, "F1 2026 Aston Martin"],
  ["STR", "Lance Stroll", "CA", 1998, 18, "F1", "aston", 78, 79, 84, 74, "F1 2026 Aston Martin"],
  ["GAS", "Pierre Gasly", "FR", 1996, 10, "F1", "alpine", 85, 85, 86, 85, "F1 2026 Alpine"],
  ["COL", "Franco Colapinto", "AR", 2003, 43, "F1", "alpine", 81, 80, 78, 78, "F1 2026 Alpine"],
  ["SAI", "Carlos Sainz Jr.", "ES", 1994, 55, "F1", "williams", 87, 88, 86, 88, "F1 2026 Williams"],
  ["ALB", "Alexander Albon", "TH", 1996, 23, "F1", "williams", 85, 85, 84, 86, "F1 2026 Williams"],
  ["LAW", "Liam Lawson", "NZ", 2002, 30, "F1", "rb", 83, 82, 80, 81, "F1 2026 Racing Bulls"],
  ["LIN", "Arvid Lindblad", "GB", 2007, 41, "F1", "rb", 82, 79, 78, 79, "F1 2026 Racing Bulls"],
  ["OCO", "Esteban Ocon", "FR", 1996, 31, "F1", "haas", 82, 84, 87, 82, "F1 2026 Haas"],
  ["BEA", "Oliver Bearman", "GB", 2005, 87, "F1", "haas", 84, 83, 80, 80, "F1 2026 Haas"],
  ["HUL", "Nico Hülkenberg", "DE", 1987, 27, "F1", "audi", 83, 84, 85, 86, "F1 2026 Audi"],
  ["BOR", "Gabriel Bortoleto", "BR", 2004, 5, "F1", "audi", 82, 81, 79, 82, "F1 2026 Audi"],
  ["PER", "Sergio Pérez", "MX", 1990, 11, "F1", "cadillac", 82, 86, 84, 78, "F1 2026 Cadillac"],
  ["BOT", "Valtteri Bottas", "FI", 1989, 77, "F1", "cadillac", 83, 83, 82, 86, "F1 2026 Cadillac"],
  ["TSU", "Yuki Tsunoda", "JP", 2000, 22, "EX", "", 83, 82, 80, 79, "F1 2026 Red Bull/Racing Bulls reserve (3 GPs subbing at Racing Bulls)"],
  ["DOO", "Jack Doohan", "AU", 2003, 7, "EX", "", 77, 76, 75, 74, "F1 2025 Alpine; 2026 Haas reserve + ELMS LMP2"],
  ["ZHO", "Zhou Guanyu", "CN", 1999, 24, "EX", "", 79, 79, 78, 82, "F1 2024 Sauber; 2026 Cadillac reserve"],
  ["MAG", "Kevin Magnussen", "DK", 1992, 20, "EX", "", 80, 84, 80, 77, "F1 2024 Haas; 2026 BMW WEC/IMSA"],
  ["SAR", "Logan Sargeant", "US", 2000, 2, "EX", "", 74, 72, 70, 70, "F1 2024 Williams; 2026 WEC GT3 (Ford/Proton)"],
  ["DEV", "Nyck de Vries", "NL", 1995, 21, "EX", "", 78, 78, 77, 78, "F1 2023 AlphaTauri; 2026 Formula E Mahindra + Le Mans winner (Toyota)"],
  ["MSC", "Mick Schumacher", "DE", 1999, 47, "EX", "", 78, 76, 77, 77, "F1 2022 Haas; 2026 IndyCar RLL #47"],
  /* s25e (the player, 11:13 PM): ex-F1 drivers from 2016-2025 who could still race: alive, not on the 2026 grid, age <= 42 or still racing (checked on their Wikipedia pages, Oct 2026). Rusty or retired drivers rated down. */
  ["VET", "Sebastian Vettel", "DE", 1987, 5, "EX", "", 81, 88, 89, 83, "F1 2022 Aston Martin; retired since 2022"],
  ["RIC", "Daniel Ricciardo", "AU", 1989, 3, "EX", "", 80, 84, 80, 78, "F1 2024 RB; retired Sept 2025"],
  ["LAT", "Nicholas Latifi", "CA", 1995, 6, "EX", "", 71, 70, 69, 72, "F1 2022 Williams; retired since 2022"],
  ["GIO", "Antonio Giovinazzi", "IT", 1993, 99, "EX", "", 79, 78, 77, 79, "F1 2021 Alfa Romeo; 2026 WEC Ferrari"],
  ["KVY", "Daniil Kvyat", "RU", 1994, 26, "EX", "", 78, 79, 78, 76, "F1 2020 AlphaTauri; 2026 Super GT JLOC Lamborghini"],
  ["GRO", "Romain Grosjean", "FR", 1986, 8, "EX", "", 78, 80, 77, 72, "F1 2020 Haas; 2026 IndyCar Dale Coyne"],
  ["VAN", "Stoffel Vandoorne", "BE", 1992, 2, "EX", "", 80, 79, 80, 81, "F1 2018 McLaren; 2026 WEC Peugeot + Aston Martin F1 reserve"],
  ["ERI", "Marcus Ericsson", "SE", 1990, 9, "EX", "", 78, 80, 78, 80, "F1 2018 Sauber; 2026 IndyCar Andretti #28"],
  ["HAR", "Brendon Hartley", "NZ", 1989, 28, "EX", "", 77, 78, 82, 80, "F1 2018 Toro Rosso; 2026 WEC Toyota"],
  ["WEH", "Pascal Wehrlein", "DE", 1994, 94, "EX", "", 80, 80, 79, 82, "F1 2017 Sauber; 2026 Formula E Porsche"],
  ["NAS", "Felipe Nasr", "BR", 1992, 12, "EX", "", 77, 78, 77, 79, "F1 2016 Sauber; 2026 IMSA Porsche Penske"],
  ["KUB", "Robert Kubica", "PL", 1984, 88, "EX", "", 76, 82, 80, 81, "F1 2021 Alfa Romeo (sub); 2026 WEC AF Corse Ferrari"],
  ["MAZ", "Nikita Mazepin", "RU", 1999, 9, "EX", "", 70, 67, 66, 66, "F1 2021 Haas; 2025 Middle East Trophy"],
  ["SIR", "Sergey Sirotkin", "RU", 1995, 35, "EX", "", 73, 72, 71, 74, "F1 2018 Williams; 2025 Middle East Trophy"],
  ["AIT", "Jack Aitken", "GB", 1995, 89, "EX", "", 77, 76, 76, 77, "F1 2020 Williams (1 GP); 2026 IMSA Cadillac (GTP champion)"],
  ["PFI", "Pietro Fittipaldi", "BR", 1996, 51, "EX", "", 75, 74, 74, 75, "F1 2020 Haas (2 GPs); 2026 IMSA Pratt Miller + Haas F1 reserve"],
  ["GUT", "Esteban Gutiérrez", "MX", 1991, 21, "EX", "", 72, 72, 71, 73, "F1 2016 Haas; last raced 2023"],
  ["PAL", "Jolyon Palmer", "GB", 1991, 30, "EX", "", 71, 70, 70, 72, "F1 2017 Renault; retired since 2017"],
  ["HRY", "Rio Haryanto", "ID", 1993, 88, "EX", "", 67, 66, 65, 67, "F1 2016 Manor; last raced 2019"],
  ["ROS", "Nico Rosberg", "DE", 1985, 6, "EX", "", 76, 82, 80, 83, "F1 2016 Mercedes (champion); retired since 2016"],
  ["DIR", "Paul di Resta", "GB", 1986, 40, "EX", "", 75, 78, 77, 79, "F1 2017 Williams (1 GP); 2026 WEC Peugeot"],
  ["CAM", "Rafael Câmara", "BR", 2005, 1, "F2", "", 79, 77, 76, 78, "F2 2026 Invicta Racing"],
  ["TSO", "Nikola Tsolov", "BG", 2006, 6, "F2", "", 78, 77, 75, 76, "F2 2026 Campos Racing"],
  ["DUN", "Alex Dunne", "IE", 2005, 15, "F2", "", 78, 77, 75, 75, "F2 2026 Rodin Motorsport"],
  ["MIN", "Gabriele Minì", "IT", 2005, 9, "F2", "", 76, 75, 74, 76, "F2 2026 MP Motorsport"],
  ["BEG", "Dino Beganovic", "SE", 2004, 7, "F2", "", 75, 74, 73, 75, "F2 2026 DAMS Lucas Oil"],
  ["LEO", "Noel León", "MX", 2004, 5, "F2", "", 75, 73, 72, 73, "F2 2026 Campos Racing"],
  ["STE", "Martinius Stenshorne", "NO", 2006, 14, "F2", "", 74, 73, 72, 73, "F2 2026 Rodin Motorsport"],
  ["DUR", "Joshua Dürksen", "PY", 2003, 2, "F2", "", 73, 74, 72, 71, "F2 2026 Invicta Racing"],
  ["MAI", "Kush Maini", "IN", 2000, 16, "F2", "", 72, 72, 71, 72, "F2 2026 ART Grand Prix"],
  ["VHO", "Laurens van Hoepen", "NL", 2005, 24, "F2", "", 73, 72, 71, 71, "F2 2026 Trident"],
  ["INT", "Tasanapol Inthraphuvasak", "TH", 2005, 17, "F2", "", 72, 71, 70, 71, "F2 2026 ART Grand Prix"],
  ["MIY", "Ritomo Miyata", "JP", 1999, 3, "F2", "", 71, 70, 72, 71, "F2 2026 Hitech"],
  ["VIL", "Rafael Villagómez", "MX", 2001, 23, "F2", "", 69, 69, 68, 69, "F2 2026 Van Amersfoort Racing"],
  ["BEN", "John Bennett", "GB", 2003, 25, "F2", "", 68, 67, 67, 68, "F2 2026 Trident"],
  ["GOE", "Oliver Goethe", "DE", 2004, 10, "F2", "", 70, 68, 67, 67, "F2 2026 MP Motorsport"],
  ["BIL", "Roman Bilinski", "PL", 2004, 8, "F2", "", 70, 68, 68, 68, "F2 2026 DAMS Lucas Oil"],
  ["MON", "Sebastián Montoya", "CO", 2005, 11, "F2", "", 70, 69, 68, 68, "F2 2026 Prema Racing"],
  ["FIT", "Emerson Fittipaldi Jr.", "BR", 2007, 20, "F2", "", 69, 67, 66, 67, "F2 2026 AIX Racing"],
  ["HER", "Colton Herta", "US", 2000, 4, "F2", "", 72, 73, 70, 69, "F2 2026 Hitech"],
  ["BOY", "Mari Boya", "ES", 2004, 12, "F2", "", 69, 67, 67, 67, "F2 2026 Prema Racing"],
  ["VAR", "Nico Varrone", "AR", 2000, 22, "F2", "", 67, 66, 66, 66, "F2 2026 Van Amersfoort Racing"],
  ["SHI", "Cian Shields", "GB", 2005, 21, "F2", "", 65, 64, 64, 64, "F2 2026 AIX Racing"],
  ["FOR", "Leonardo Fornaroli", "IT", 2004, 1, "F2X", "", 78, 77, 76, 79, "F2 2025 Invicta (champion); 2026 McLaren F1 reserve"],
  ["CRA", "Jak Crawford", "US", 2005, 11, "F2X", "", 78, 76, 75, 76, "F2 2025 DAMS (2nd); 2026 Aston Martin F1 reserve"],
  ["VSR", "Richard Verschoor", "NL", 2000, 6, "F2X", "", 76, 77, 75, 76, "F2 2025 MP Motorsport (3rd); 2026 ELMS LMP2"],
  ["BRO", "Luke Browning", "GB", 2002, 7, "F2X", "", 77, 76, 75, 75, "F2 2025 Hitech (4th); 2026 Williams F1 reserve"],
  ["MAR", "Pepe Martí", "ES", 2005, 3, "F2X", "", 76, 74, 73, 73, "F2 2025 Campos; 2025-26 Formula E Cupra Kiro"],
  ["STA", "Roman Staněk", "CZ", 2004, 2, "F2X", "", 74, 72, 72, 72, "F2 2025 Invicta; 2026 Super Formula"],
  ["MTS", "Victor Martins", "FR", 2001, 14, "F2X", "", 75, 73, 73, 73, "F2 2025 ART; 2026 WEC Alpine + Williams F1 test driver"],
  ["COR", "Amaury Cordeel", "BE", 2002, 16, "F2X", "", 66, 64, 64, 63, "F2 2025 Rodin; 2026 GT World Challenge (WRT)"],
  ["MEG", "Sami Meguetounif", "FR", 2004, 22, "F2X", "", 66, 65, 65, 65, "F2 2025 Trident; 2026 ELMS LMP2"],
  ["EST", "Max Esterson", "US", 2002, 23, "F2X", "", 65, 64, 64, 64, "F2 2025 Trident; 2026 IMSA GTD Pro"],
  ["UGO", "Ugo Ugochukwu", "US", 2007, 2, "F3", "", 73, 71, 70, 72, "F3 2026 Campos Racing"],
  ["SLA", "Freddie Slater", "GB", 2008, 5, "F3", "", 74, 71, 70, 70, "F3 2026 Trident"],
  ["TAP", "Tuukka Taponen", "FI", 2006, 8, "F3", "", 71, 70, 69, 68, "F3 2026 MP Motorsport"],
  ["KAT", "Taito Kato", "JP", 2007, 10, "F3", "", 70, 69, 68, 69, "F3 2026 ART Grand Prix"],
  ["NAE", "Théophile Naël", "FR", 2007, 1, "F3", "", 69, 68, 67, 68, "F3 2026 Campos Racing"],
  ["CLE", "Pedro Clerot", "BR", 2007, 17, "F3", "", 69, 67, 67, 67, "F3 2026 Rodin Motorsport"],
  ["RIV", "Ernesto Rivera", "MX", 2008, 3, "F3", "", 68, 67, 66, 66, "F3 2026 Campos Racing"],
  ["BAD", "Brando Badoer", "IT", 2006, 18, "F3", "", 67, 66, 66, 67, "F3 2026 Rodin Motorsport"],
  ["STM", "Noah Strømsted", "DK", 2007, 4, "F3", "", 68, 66, 65, 65, "F3 2026 Trident"],
  ["YAM", "Hiyu Yamakoshi", "JP", 2006, 14, "F3", "", 67, 66, 65, 66, "F3 2026 Van Amersfoort Racing (also F2 2026 VAR sub, rd 12)"],
  ["WHA", "James Wharton", "AU", 2006, 21, "F3", "", 65, 64, 64, 64, "F3 2026 Prema Racing (F2 2025 Trident sub, rd 13)"],
  ["TRA", "Tim Tramnitz", "DE", 2004, 17, "F3X", "", 70, 69, 68, 69, "F3 2025 MP Motorsport (4th); 2026 BMW factory sportscar driver"]
];
const CAT_NAME = { F1: 'F1 2026', EX: 'EX-F1', F2: 'F2', F2X: 'EX-F2', F3: 'F3', F3X: 'EX-F3', ME: 'YOU' };
const ovrOf = d => Math.round((0.4 * d.pace + 0.25 * d.racecraft + 0.15 * d.wet + 0.2 * d.consistency) * 10) / 10;
/* salary in $M a season: follows the rating (x1.15 per point), a mid F3 driver ~0.5, an F2 front-runner ~3, Verstappen ~36 */
const salaryOf = o => Math.max(0.3, Math.round(0.25 * Math.pow(1.15, o - 60) * 10) / 10);
/* driver part of the pace (share of the lap) for a driver who is not in the calibrated table: on the same scale as the calibrated 2026 drivers (Verstappen 95.6 -> 0.0005,
   ~80-rated -> 0.004), so a modest effect next to the car tiers (Mercedes to Cadillac = 0.058): a 65-rated F3 driver ~0.008 */
const gapOf = o => Math.max(0, Math.min(0.015, 0.0005 + (95.6 - o) * 0.00025));
const LIST = ROWS.map(r => { const d = { code: r[0], name: r[1], nat: r[2], born: r[3], num: r[4] || null, cat: r[5], team: r[6] || '', pace: r[7], racecraft: r[8], wet: r[9], consistency: r[10], last: r[11] };
  d.ovr = ovrOf(d); d.salary = salaryOf(d.ovr); return d; });
const BY = {}; LIST.forEach(d => BY[d.code] = d);
const isFree = d => d.cat === 'EX' || d.cat === 'F2X' || d.cat === 'F3X';
const group = d => d.cat === 'F1' ? 'current' : isFree(d) ? 'free' : d.cat === 'F2' ? 'f2' : d.cat === 'F3' ? 'f3' : 'other';
const lastName = n => { const s = String(n || '').trim(); if (/^Zhou\s/.test(s)) return 'Zhou'; /* family name first */ const m = s.match(/\s((?:di|de|da|van|von|le)\s\S+)$/i); if (m && !/^de\s/i.test(m[1]) || m && /^de Vries$/i.test(m[1])) return m[1]; /* s25e: di Resta */ return s.split(/\s+/).filter(w => !/^(jr\.?|sr\.?)$/i.test(w)).pop() || n; };
window.F1DB = { LIST, BY, CAT_NAME, ovrOf, salaryOf, gapOf, isFree, group, lastName, YEAR: 2026,
  get(code) { return BY[code] || (window.F1DB.extra && window.F1DB.extra[code]) || null; },
  age(d, year) { return (year || 2026) - (d.born || 2000); },
  extra: {} /* career-made drivers (the player's own driver, regens) are registered here at run time */ };
})();
