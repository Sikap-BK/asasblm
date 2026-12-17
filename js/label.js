/* ============================================================
   ASAS — Label Sampul Rapor (Nama & NISN)
   • Satu box: Nama, di bawahnya NISN  (ukuran awal 10,5 × 3 cm)
   • Box terpisah: box Nama dan box NISN (masing-masing 10,5 × 1,5 cm)
   • Ukuran box, jenis & ukuran huruf, garis, jarak — diatur admin dan tersimpan
   • Kertas A4 / F4, cetak per kelas, semua, atau pilih nama
   Ditampilkan sebagai tab di Cetak Dokumen.
   ============================================================ */
'use strict';
const LB_AWAL = {
  bentuk: 'satu',
  satu: { w: 105, h: 30, fsNama: 16, fsNisn: 13 },
  pisah: { w: 105, h: 15, fsNama: 15, fsNisn: 14, jarakDalam: 3 },
  font: 'arial', tebal: true, kapital: false, awalan: true, rata: 'center', garis: 'solid', jarak: 4
};
const LB_FONT = { arial: ['Arial', 'Arial, Helvetica, sans-serif'], times: ['Times New Roman', '"Times New Roman", Times, serif'], calibri: ['Calibri', 'Calibri, Carlito, Arial, sans-serif'], tahoma: ['Tahoma', 'Tahoma, Verdana, sans-serif'] };
const LB_MARGIN = 10;
const Lb = { scope: 'kelas', kelas: '', pilih: new Set(), cari: '', mulai: 1 };
/** Pengaturan label (tersimpan di Pengaturan), digabung dengan nilai awal. */
function lbSet() {
  const s = DB.set.labelRapor || {};
  return Object.assign({}, LB_AWAL, s, { satu: Object.assign({}, LB_AWAL.satu, s.satu), pisah: Object.assign({}, LB_AWAL.pisah, s.pisah) });
}
const lbSimpan = kv => Data.set({ labelRapor: Object.assign(lbSet(), kv) });

/** Ukuran satu "unit" label per siswa (mm) dan susunannya di kertas. */
function lbTata(c, kertas) {
  const b = c[c.bentuk], [pw, ph] = PAPER[kertas] || PAPER.A4, g = +c.jarak;
  const uw = b.w, uh = c.bentuk === 'pisah' ? b.h * 2 + +b.jarakDalam : b.h;
  const cols = Math.max(1, Math.floor((pw - 2 * LB_MARGIN + g) / (uw + g))), rows = Math.max(1, Math.floor((ph - 2 * LB_MARGIN + g) / (uh + g)));
  return { pw, ph, uw, uh, cols, rows, per: cols * rows, terlalu: uw > pw - 2 * LB_MARGIN || uh > ph - 2 * LB_MARGIN };
}
function lbUnit(s, c) {
  const b = c[c.bentuk], fam = (LB_FONT[c.font] || LB_FONT.arial)[1], pad = Math.min(4, b.w * .04);
  const nama = c.kapital ? String(s.nama).toUpperCase() : s.nama, nisn = (c.awalan ? 'NISN : ' : '') + s.nisn;
  const teks = (t, fs, tebal) => `<div style="font-size:${fs}pt;font-weight:${tebal ? 700 : 400};text-align:${c.rata}">${baris1(t, fs, b.w - 2 * pad, fam, tebal)}</div>`;
  const box = (isi, h) => `<div class="lb lb-${c.garis}" style="width:${b.w}mm;height:${h}mm;padding:0 ${pad}mm;font-family:${fam.replace(/"/g, "'")};align-items:${c.rata === 'left' ? 'flex-start' : 'center'}">${isi}</div>`;
  if (c.bentuk === 'pisah') return `<div class="lb-u" style="gap:${b.jarakDalam}mm">${box(teks(nama, b.fsNama, c.tebal), b.h)}${box(teks(nisn, b.fsNisn, false), b.h)}</div>`;
  return `<div class="lb-u">${box(teks(nama, b.fsNama, c.tebal) + `<div style="height:${Math.max(.6, b.h * .04)}mm"></div>` + teks(nisn, b.fsNisn, false), b.h)}</div>`;
}
function lbLembar(slot, c, t) {
  return `<div class="lb-sheet" style="grid-template-columns:repeat(${t.cols},${t.uw}mm);grid-auto-rows:${t.uh}mm;gap:${c.jarak}mm">${slot.map(s => s ? lbUnit(s, c) : `<div></div>`).join('')}</div>`;
}
function lbSlot(per) {
  const list = DB.siswa.filter(s => Lb.scope === 'pilih' ? Lb.pilih.has(s.nisn) : Lb.scope === 'kelas' ? s.kelas === Lb.kelas : true)
    .sort((a, b) => cmpKelas(a.kelas, b.kelas) || nat(a.nama, b.nama));
  const lewat = Lb.scope === 'pilih' ? clamp((+Lb.mulai || 1) - 1, 0, per - 1) : 0;
  return Array(lewat).fill(null).concat(list);
}

/* ---------- panel pilihan (dipanggil dari halaman Cetak Dokumen) ---------- */
function lbOpsiHTML() {
  const c = lbSet(), b = c[c.bentuk], t = lbTata(c, Ck.kertas), kelas = daftarKelas();
  if (!Lb.kelas || !kelas.includes(Lb.kelas)) Lb.kelas = kelas[0] || '';
  const seg = (act, list, nilai) => `<span class="seg">${list.map(k => `<button class="${String(nilai) === String(k[0]) ? 'on' : ''}" data-act="${act}" data-v="${k[0]}">${k[1]}</button>`).join('')}</span>`;
  /* isian teks berpapan angka: menerima koma (10,5) maupun titik (10.5) */
  const num = (label, nama, nilai, attr, hint) => `<label class="fld"><span>${label}</span><input class="in" type="text" inputmode="decimal" name="${nama}" value="${String(Math.round(nilai * 100) / 100).replace('.', ',')}" data-ch="lbAngka" ${attr}>${hint ? '<small>' + hint + '</small>' : ''}</label>`;
  const dipilih = DB.siswa.filter(s => Lb.pilih.has(s.nisn)).sort((a, b2) => cmpKelas(a.kelas, b2.kelas) || nat(a.nama, b2.nama));
  const opsi = `<div class="fld"><span>Ukuran kertas</span>${seg('ckKertas', [['A4', 'A4'], ['F4', 'F4']], Ck.kertas)}</div>
    <div class="fld"><span>Bentuk label</span>${seg('lbBentuk', [['satu', 'Satu box (Nama + NISN)'], ['pisah', 'Box Nama & NISN terpisah']], c.bentuk)}</div>
    <div class="fld"><span>Cetak untuk</span>${seg('lbScope', [['kelas', 'Per kelas'], ['pilih', 'Per nama'], ['semua', 'Semua siswa']], Lb.scope)}</div>
    ${Lb.scope === 'kelas' ? `<label class="fld"><span>Kelas</span><select class="in" data-ch="lbKelas">${opts(kelas, Lb.kelas)}</select></label>` : ''}
    ${Lb.scope === 'pilih' ? `<div class="fld"><span>Siswa yang dicetak (${dipilih.length})</span>
        ${dipilih.length ? `<div class="row" style="gap:6px;margin-bottom:8px">${dipilih.length > 1 ? `<button class="btn sm dan" data-act="lbKosongkan">${ic('trash')} Kosongkan</button>` : ''}${dipilih.map(s => `<span class="bdg pr" style="padding:3px 4px 3px 9px">${esc(s.nama)} <span class="mu">${esc(s.kelas)}</span><button class="ib" style="width:22px;height:22px" data-act="lbLepas" data-n="${esc(s.nisn)}" aria-label="Lepas ${esc(s.nama)}">${ic('x')}</button></span>`).join('')}</div>` : ''}
        <div class="srch" style="max-width:none;margin-bottom:6px">${ic('search')}<input class="in" placeholder="Cari nama, NISN, atau kelas…" value="${esc(Lb.cari)}" data-on="lbCari" aria-label="Cari siswa"></div>
        <div id="lb-pilih-list" class="ck-pilih"></div></div>
      <label class="fld"><span>Mulai cetak dari label ke-</span><select class="in" data-ch="lbMulai">${opts(Array.from({ length: t.per }, (_, i) => [i + 1, i + 1 === 1 ? '1 (kertas baru)' : String(i + 1)]), Lb.mulai)}</select><small>Untuk kertas yang sebagian sudah terpakai.</small></label>` : ''}
    <details class="kt-det" open><summary>Ukuran box & huruf</summary>
      <div class="f2">${num(c.bentuk === 'pisah' ? 'Lebar tiap box (cm)' : 'Lebar box (cm)', 'w', b.w / 10, 'min="2" max="20" step="0.1"')}${num(c.bentuk === 'pisah' ? 'Tinggi tiap box (cm)' : 'Tinggi box (cm)', 'h', b.h / 10, 'min="0.6" max="15" step="0.1"')}</div>
      <div class="f2">${num('Ukuran huruf Nama (pt)', 'fsNama', b.fsNama, 'min="6" max="48" step="0.5"')}${num('Ukuran huruf NISN (pt)', 'fsNisn', b.fsNisn, 'min="6" max="48" step="0.5"')}</div>
      <label class="fld"><span>Jenis huruf</span><select class="in" data-ch="lbFont">${opts(Object.keys(LB_FONT).map(k => [k, LB_FONT[k][0]]), c.font)}</select></label>
      <div class="fld"><span>Perataan teks</span>${seg('lbRata', [['center', 'Tengah'], ['left', 'Kiri']], c.rata)}</div>
      <div class="fld"><span>Garis box</span>${seg('lbGaris', [['solid', 'Garis utuh'], ['dashed', 'Putus-putus'], ['none', 'Tanpa garis']], c.garis)}</div>
      <div class="f2">${num('Jarak antar label (mm)', 'jarak', c.jarak, 'min="0" max="30" step="0.5"')}${c.bentuk === 'pisah' ? num('Jarak box Nama–NISN (mm)', 'jarakDalam', b.jarakDalam, 'min="0" max="30" step="0.5"') : '<span></span>'}</div>
      <label class="chk" style="margin-bottom:8px"><input type="checkbox" data-ch="lbCek" name="tebal" ${c.tebal ? 'checked' : ''}><span>Nama dicetak tebal</span></label>
      <label class="chk" style="margin-bottom:8px"><input type="checkbox" data-ch="lbCek" name="kapital" ${c.kapital ? 'checked' : ''}><span>Nama huruf kapital semua</span></label>
      <label class="chk" style="margin-bottom:12px"><input type="checkbox" data-ch="lbCek" name="awalan" ${c.awalan ? 'checked' : ''}><span>Tulis "NISN :" di depan nomor</span></label>
      <button class="btn sm" data-act="lbReset">${ic('refresh')} Kembalikan ukuran & huruf awal</button></details>`;
  const n = lbSlot(t.per).filter(Boolean).length;
  const info = `<b>${n}</b> label · <b>${t.per}</b> label per lembar (${t.cols} × ${t.rows}) · <b>${n ? Math.ceil(lbSlot(t.per).length / t.per) : 0}</b> lembar ${Ck.kertas}`
    + `<div class="mu" style="font-size:12px;margin-top:4px">Nama yang terlalu panjang otomatis mengecil agar tetap satu baris.</div>`
    + (t.terlalu ? `<div class="note wa" style="margin-top:10px">${ic('alert')}<span>Ukuran box melebihi kertas ${Ck.kertas}. Perkecil lebar/tinggi box.</span></div>` : '');
  return { opsi, info, n: t.terlalu ? 0 : n };
}
function lbPreview(p) {
  const c = lbSet(), t = lbTata(c, Ck.kertas), slot = lbSlot(t.per).slice(0, t.per);
  p.style.cssText = `width:${t.pw}mm;height:${t.ph}mm;padding:${LB_MARGIN}mm`;
  p.innerHTML = slot.some(Boolean) ? lbLembar(slot, c, t) : emptyBox(Lb.scope === 'pilih' ? 'Belum ada siswa dipilih' : 'Tidak ada siswa', Lb.scope === 'pilih' ? 'Cari lalu centang nama siswa.' : '');
  fitPaper('#ck-pv', t.pw, .85);
}
function lbCetak() {
  const c = lbSet(), t = lbTata(c, Ck.kertas), slot = lbSlot(t.per), pages = [];
  for (let i = 0; i < slot.length; i += t.per) pages.push(lbLembar(slot.slice(i, i + t.per), c, t));
  printDoc(pages, Ck.kertas, LB_MARGIN + 'mm');
}
function lbDaftarPilih() {
  const el = $('#lb-pilih-list'); if (!el) return;
  const q = Lb.cari.trim().toLowerCase();
  const cocok = DB.siswa.filter(s => !q || (s.nama + ' ' + s.nisn + ' ' + s.nis + ' ' + s.kelas).toLowerCase().includes(q)).sort((a, b) => cmpKelas(a.kelas, b.kelas) || nat(a.nama, b.nama));
  const tampil = cocok.slice(0, 60);
  el.innerHTML = tampil.length ? tampil.map(s => `<label class="chk ck-opsi"><input type="checkbox" data-ch="lbPilih" data-n="${esc(s.nisn)}" ${Lb.pilih.has(s.nisn) ? 'checked' : ''}><span><b>${esc(s.nama)}</b><small>${esc(s.kelas)} · NISN ${esc(s.nisn)}</small></span></label>`).join('')
    + (cocok.length > tampil.length ? `<p class="mu" style="font-size:12px;padding:6px 4px">${cocok.length - tampil.length} siswa lain — ketik nama untuk mempersempit.</p>` : '')
    : `<p class="mu" style="padding:10px 4px">Tidak ada siswa yang cocok.</p>`;
}
const lbSegar = () => { const g = ($('#lb-pilih-list') || {}).scrollTop || 0; rerender(); const el = $('#lb-pilih-list'); if (el) el.scrollTop = g; };

Act.lbBentuk = t => { lbSimpan({ bentuk: t.dataset.v }); Lb.mulai = 1; rerender(); };
Act.lbScope = t => { Lb.scope = t.dataset.v; rerender(); };
Act.lbRata = t => { lbSimpan({ rata: t.dataset.v }); rerender(); };
Act.lbGaris = t => { lbSimpan({ garis: t.dataset.v }); rerender(); };
Act.lbReset = () => { const c = lbSet(); lbSimpan({ [c.bentuk]: Object.assign({}, LB_AWAL[c.bentuk]), font: LB_AWAL.font, tebal: LB_AWAL.tebal, kapital: LB_AWAL.kapital, awalan: LB_AWAL.awalan, rata: LB_AWAL.rata, garis: LB_AWAL.garis, jarak: LB_AWAL.jarak }); rerender(); toast('Ukuran & huruf dikembalikan ke awal.'); };
On.lbKelas = t => { Lb.kelas = t.value; rerender(); };
On.lbFont = t => { lbSimpan({ font: t.value }); rerender(); };
On.lbCek = t => { lbSimpan({ [t.name]: t.checked }); rerender(); };
On.lbMulai = t => { Lb.mulai = +t.value || 1; rerender(); };
/** Angka ukuran: cm untuk box (disimpan mm), pt untuk huruf, mm untuk jarak. */
On.lbAngka = t => {
  const c = lbSet(), b = Object.assign({}, c[c.bentuk]), v = parseFloat(String(t.value).replace(',', '.'));
  if (!isFinite(v)) { rerender(); return; }
  const batas = { w: [20, 200], h: [6, 150], fsNama: [6, 48], fsNisn: [6, 48], jarakDalam: [0, 30], jarak: [0, 30] }[t.name];
  if (t.name === 'jarak') { lbSimpan({ jarak: clamp(v, 0, 30) }); rerender(); return; }
  const nilai = t.name === 'w' || t.name === 'h' ? Math.round(v * 100) / 10 : v;   // cm → mm (ketelitian 0,1 mm)
  b[t.name] = clamp(nilai, batas[0], batas[1]);
  lbSimpan({ [c.bentuk]: b }); rerender();
};
On.lbCari = debounce(t => { Lb.cari = t.value; lbDaftarPilih(); }, 150);
On.lbPilih = t => { t.checked ? Lb.pilih.add(t.dataset.n) : Lb.pilih.delete(t.dataset.n); lbSegar(); };
Act.lbLepas = t => { Lb.pilih.delete(t.dataset.n); lbSegar(); };
Act.lbKosongkan = () => { Lb.pilih.clear(); lbSegar(); };
