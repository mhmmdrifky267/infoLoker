"use client";

export default function JobsError({ reset }: { reset: () => void }) {
  return (
    <main className="shell error-state">
      <p className="eyebrow eyebrow--plain">Terjadi gangguan</p>
      <h1>Hasil pencarian belum dapat dimuat</h1>
      <p>Silakan coba muat ulang pencarian. Filter yang dipilih tidak berubah.</p>
      <button className="button button--accent" type="button" onClick={reset}>
        Muat ulang
      </button>
    </main>
  );
}
