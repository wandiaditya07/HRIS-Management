// PPh 21 TER Tables (PP 58/2023 & PMK 168/2023)
const TER_A = [ { max: 5400000, rate: 0 }, { max: 5650000, rate: 0.0025 }, { max: 5950000, rate: 0.005 }, { max: 6300000, rate: 0.0075 }, { max: 6750000, rate: 0.01 }, { max: 7500000, rate: 0.0125 }, { max: 8550000, rate: 0.015 }, { max: 9650000, rate: 0.0175 }, { max: 10050000, rate: 0.02 }, { max: 10350000, rate: 0.0225 }, { max: 10700000, rate: 0.025 }, { max: 11050000, rate: 0.03 }, { max: 11600000, rate: 0.035 }, { max: 12500000, rate: 0.04 }, { max: 13750000, rate: 0.05 }, { max: 15100000, rate: 0.06 }, { max: 16950000, rate: 0.07 }, { max: 19750000, rate: 0.08 }, { max: 24150000, rate: 0.09 }, { max: 26450000, rate: 0.1 }, { max: 28000000, rate: 0.11 }, { max: 30050000, rate: 0.12 }, { max: 32400000, rate: 0.13 }, { max: 35400000, rate: 0.14 }, { max: 39100000, rate: 0.15 }, { max: 43850000, rate: 0.16 }, { max: 47800000, rate: 0.17 }, { max: 51400000, rate: 0.18 }, { max: 56300000, rate: 0.19 }, { max: 62200000, rate: 0.2 }, { max: 68600000, rate: 0.21 }, { max: 77500000, rate: 0.22 }, { max: 89000000, rate: 0.23 }, { max: 103000000, rate: 0.24 }, { max: 125000000, rate: 0.25 }, { max: 157000000, rate: 0.26 }, { max: 206000000, rate: 0.27 }, { max: 337000000, rate: 0.28 }, { max: 454000000, rate: 0.29 }, { max: 550000000, rate: 0.3 }, { max: 695000000, rate: 0.31 }, { max: 910000000, rate: 0.32 }, { max: 1400000000, rate: 0.33 }, { max: Infinity, rate: 0.34 } ];
const TER_B = [ { max: 6200000, rate: 0 }, { max: 6500000, rate: 0.0025 }, { max: 6850000, rate: 0.005 }, { max: 7300000, rate: 0.0075 }, { max: 9200000, rate: 0.01 }, { max: 10750000, rate: 0.015 }, { max: 11250000, rate: 0.02 }, { max: 11600000, rate: 0.025 }, { max: 12600000, rate: 0.03 }, { max: 13600000, rate: 0.04 }, { max: 14950000, rate: 0.05 }, { max: 16400000, rate: 0.06 }, { max: 18450000, rate: 0.07 }, { max: 21850000, rate: 0.08 }, { max: 26000000, rate: 0.09 }, { max: 27700000, rate: 0.1 }, { max: 29350000, rate: 0.11 }, { max: 31450000, rate: 0.12 }, { max: 33950000, rate: 0.13 }, { max: 37100000, rate: 0.14 }, { max: 41100000, rate: 0.15 }, { max: 45800000, rate: 0.16 }, { max: 49500000, rate: 0.17 }, { max: 53800000, rate: 0.18 }, { max: 58500000, rate: 0.19 }, { max: 64000000, rate: 0.2 }, { max: 71000000, rate: 0.21 }, { max: 80000000, rate: 0.22 }, { max: 93000000, rate: 0.23 }, { max: 109000000, rate: 0.24 }, { max: 129000000, rate: 0.25 }, { max: 163000000, rate: 0.26 }, { max: 211000000, rate: 0.27 }, { max: 374000000, rate: 0.28 }, { max: 459000000, rate: 0.29 }, { max: 555000000, rate: 0.3 }, { max: 704000000, rate: 0.31 }, { max: 957000000, rate: 0.32 }, { max: 1405000000, rate: 0.33 }, { max: Infinity, rate: 0.34 } ];
const TER_C = [ { max: 6600000, rate: 0 }, { max: 6950000, rate: 0.0025 }, { max: 7350000, rate: 0.005 }, { max: 7800000, rate: 0.0075 }, { max: 8850000, rate: 0.01 }, { max: 9800000, rate: 0.0125 }, { max: 10950000, rate: 0.015 }, { max: 11200000, rate: 0.0175 }, { max: 12050000, rate: 0.02 }, { max: 12950000, rate: 0.03 }, { max: 14150000, rate: 0.04 }, { max: 15550000, rate: 0.05 }, { max: 17050000, rate: 0.06 }, { max: 19500000, rate: 0.07 }, { max: 22700000, rate: 0.08 }, { max: 26600000, rate: 0.09 }, { max: 28100000, rate: 0.1 }, { max: 30100000, rate: 0.11 }, { max: 32600000, rate: 0.12 }, { max: 35400000, rate: 0.13 }, { max: 38900000, rate: 0.14 }, { max: 43000000, rate: 0.15 }, { max: 47400000, rate: 0.16 }, { max: 51200000, rate: 0.17 }, { max: 55800000, rate: 0.18 }, { max: 60400000, rate: 0.19 }, { max: 66700000, rate: 0.2 }, { max: 74500000, rate: 0.21 }, { max: 83200000, rate: 0.22 }, { max: 95600000, rate: 0.23 }, { max: 110000000, rate: 0.24 }, { max: 134000000, rate: 0.25 }, { max: 169000000, rate: 0.26 }, { max: 221000000, rate: 0.27 }, { max: 390000000, rate: 0.28 }, { max: 463000000, rate: 0.29 }, { max: 561000000, rate: 0.3 }, { max: 709000000, rate: 0.31 }, { max: 965000000, rate: 0.32 }, { max: 1419000000, rate: 0.33 }, { max: Infinity, rate: 0.34 } ];

// PTKP tahunan resmi (UU HPP / PMK 168/2023)
const PTKP_ANNUAL = {
  'TK/0': 54000000,
  'TK/1': 58500000,
  'TK/2': 63000000,
  'TK/3': 67500000,
  'K/0': 58500000,
  'K/1': 63000000,
  'K/2': 67500000,
  'K/3': 72000000,
};

// Plafon upah resmi BPJS Indonesia 2025–2026
const BPJS_CAPS = {
  KESEHATAN_MAX: 12000000,
  JP_MAX_2025: 10547400,
  JP_MAX_2026_MAR: 11086300,
  JKP_MAX: 5000000,
};

const getJpCap = (month, year) => {
  const m = Number(month || new Date().getMonth() + 1);
  const y = Number(year || new Date().getFullYear());
  if (y > 2026 || (y === 2026 && m >= 3)) return BPJS_CAPS.JP_MAX_2026_MAR;
  return BPJS_CAPS.JP_MAX_2025;
};

const computeBpjs = (basisUpah, statusJp, month, year) => {
  const basis = Math.max(0, Number(basisUpah || 0));
  const kesBasis = Math.min(basis, BPJS_CAPS.KESEHATAN_MAX);
  const jpCap = getJpCap(month, year);
  const jpBasis = statusJp === 'Ya' ? Math.min(basis, jpCap) : 0;

  const kes_pt = Math.round(kesBasis * 0.04);
  const kes_kar = Math.round(kesBasis * 0.01);
  const jkk = Math.round(basis * 0.0024);
  const jkm = Math.round(basis * 0.003);
  const jht_pt = Math.round(basis * 0.037);
  const jht_kar = Math.round(basis * 0.02);
  const jp_pt = statusJp === 'Ya' ? Math.round(jpBasis * 0.02) : 0;
  const jp_kar = statusJp === 'Ya' ? Math.round(jpBasis * 0.01) : 0;
  const jkp_info = Math.round(Math.min(basis, BPJS_CAPS.JKP_MAX) * 0.0046); // Rekomposisi pemerintah/JKK (informasional)

  return {
    basis_upah: Math.round(basis),
    kes_basis: Math.round(kesBasis),
    jp_basis: Math.round(jpBasis),
    kes_cap: BPJS_CAPS.KESEHATAN_MAX,
    jp_cap: jpCap,
    kes_pt,
    kes_kar,
    jkk,
    jkm,
    jht_pt,
    jht_kar,
    jp_pt,
    jp_kar,
    jkp_info,
    total_iuran: kes_pt + kes_kar + jkk + jkm + jht_pt + jht_kar + jp_pt + jp_kar,
    total_kar: kes_kar + jht_kar + jp_kar,
  };
};

// Tarif lembur progresif sesuai PP 35/2021 (UU Cipta Kerja)
const calculateProgressiveOvertime = (hourlyRate, hours, isHoliday = false) => {
  const h = Math.max(0, Number(hours || 0));
  const rate = Math.max(0, Number(hourlyRate || 0));
  if (h <= 0 || rate <= 0) return { amount: 0, multiplier_summary: '-' };

  if (isHoliday) {
    // Pola 5 hari kerja: 8 jam pertama 2x, jam ke-9 3x, jam ke-10+ 4x
    const h2 = Math.min(h, 8);
    const h3 = Math.min(Math.max(0, h - 8), 1);
    const h4 = Math.max(0, h - 9);
    return {
      amount: Math.round(rate * (h2 * 2 + h3 * 3 + h4 * 4)),
      multiplier_summary: 'Libur (2x/3x/4x)',
    };
  }
  // Hari kerja: jam ke-1 1.5x, jam ke-2 dst 2x
  const h1 = Math.min(h, 1);
  const h2 = Math.max(0, h - 1);
  return {
    amount: Math.round(rate * (h1 * 1.5 + h2 * 2)),
    multiplier_summary: h > 1 ? '1.5x jam-1, 2x dst' : '1.5x',
  };
};

const getKategoriTER = (statusString) => {
  const s = statusString ? statusString.toUpperCase() : 'TK/0';
  if (['TK/0', 'TK/1', 'K/0'].includes(s)) return 'A';
  if (['TK/2', 'TK/3', 'K/1', 'K/2'].includes(s)) return 'B';
  if (s === 'K/3') return 'C';
  return 'A';
};

const calculatePPh21TER = (bruto, statusString) => {
  const kategori = getKategoriTER(statusString);
  let tabel = TER_A;
  if (kategori === 'B') tabel = TER_B;
  if (kategori === 'C') tabel = TER_C;

  let tarif = 0;
  let terCode = '';
  for (let i = 0; i < tabel.length; i++) {
    if (bruto <= tabel[i].max) {
      tarif = tabel[i].rate;
      terCode = `TER ${kategori}${i + 1}`;
      break;
    }
  }
  return {
    pph: Math.round(bruto * tarif),
    tarif,
    tarif_pct: Number((tarif * 100).toFixed(2)),
    kategori: `TER ${kategori}`,
    ter_code: terCode,
  };
};

// Perhitungan ulang PPh 21 Masa Pajak Terakhir (Desember / Resign) — PMK 168/2023 & Pasal 17 UU HPP
const calculatePPh21Annual = ({ annualBruto, annualJhtKar = 0, annualJpKar = 0, statusString = 'TK/0', monthsWorked = 12 }) => {
  const bruto = Math.max(0, Number(annualBruto || 0));
  const biayaJabatan = Math.min(bruto * 0.05, Math.min(12, Math.max(1, monthsWorked)) * 500000); // max Rp 6jt/tahun
  const neto = Math.max(0, bruto - biayaJabatan - Number(annualJhtKar || 0) - Number(annualJpKar || 0));
  const ptkp = PTKP_ANNUAL[String(statusString || 'TK/0').toUpperCase()] || PTKP_ANNUAL['TK/0'];
  const pkpRaw = Math.max(0, neto - ptkp);
  const pkp = Math.floor(pkpRaw / 1000) * 1000; // Pembulatan ribuan ke bawah sesuai DJP

  // Tarif Progresif Pasal 17 UU HPP
  let remaining = pkp;
  let tax = 0;
  const brackets = [
    { limit: 60000000, rate: 0.05 },
    { limit: 190000000, rate: 0.15 },   // 60jt - 250jt
    { limit: 250000000, rate: 0.25 },   // 250jt - 500jt
    { limit: 4500000000, rate: 0.30 },  // 500jt - 5M
    { limit: Infinity, rate: 0.35 },    // > 5M
  ];
  for (const b of brackets) {
    if (remaining <= 0) break;
    const chunk = Math.min(remaining, b.limit);
    tax += chunk * b.rate;
    remaining -= chunk;
  }

  return {
    biaya_jabatan: Math.round(biayaJabatan),
    neto: Math.round(neto),
    ptkp,
    pkp,
    pph_annual: Math.round(tax),
  };
};

module.exports = {
  BPJS_CAPS,
  PTKP_ANNUAL,
  getJpCap,
  computeBpjs,
  calculateProgressiveOvertime,
  calculatePPh21TER,
  calculatePPh21Annual,
  getKategoriTER,
};
