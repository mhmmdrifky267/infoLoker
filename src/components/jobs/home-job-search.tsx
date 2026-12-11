"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AutocompleteInput } from "@/components/jobs/autocomplete-input";
import { dummyJobs } from "@/lib/data/dummy-jobs";
import {
  indonesiaProvinces,
  indonesiaRegencies,
} from "@/lib/data/indonesia-regions";
import {
  normalizeSearchText,
  type SearchSuggestion,
} from "@/lib/data/search-suggestions";

const jobSuggestions: SearchSuggestion[] = dummyJobs.map((job) => ({
  value: job.title,
  label: job.title,
  description: job.companyName,
  searchText: `${job.companyName} ${job.locationLabel} ${job.industryLabel}`,
}));

const locationSuggestions: SearchSuggestion[] = [
  ...indonesiaProvinces.map((province) => ({
    value: province.name,
    label: province.name,
    description: "Provinsi",
    searchText: province.id,
  })),
  ...indonesiaRegencies.map((regency) => ({
    value: regency.name,
    label: regency.name,
    description: indonesiaProvinces.find(({ id }) => id === regency.provinceId)?.name,
    searchText: regency.id,
  })),
];

export function HomeJobSearch() {
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const normalizedQuery = normalizeSearchText(query);
  const normalizedLocation = normalizeSearchText(location);
  const selectedProvince = indonesiaProvinces.find(
    (province) => normalizeSearchText(province.name) === normalizedLocation,
  );
  const selectedRegency = indonesiaRegencies.find(
    (regency) => normalizeSearchText(regency.name) === normalizedLocation,
  );

  const matches = useMemo(
    () =>
      dummyJobs.filter((job) => {
        const jobText = normalizeSearchText(
          `${job.title} ${job.companyName} ${job.industryLabel} ${job.locationLabel}`,
        );
        return (
          (!normalizedQuery || jobText.includes(normalizedQuery)) &&
          (!normalizedLocation ||
            (selectedProvince
              ? job.provinceCode === selectedProvince.id
              : selectedRegency
                ? job.cityCode === selectedRegency.id
                : normalizeSearchText(job.locationLabel).includes(normalizedLocation)))
        );
      }),
    [normalizedLocation, normalizedQuery, selectedProvince, selectedRegency],
  );

  const resultsHref = `/loker?${new URLSearchParams({
    ...(query ? { q: query } : {}),
    ...(location ? { lokasi: location } : {}),
  }).toString()}`;

  return (
    <div className="hero-search-area">
      <form className="job-search" action="/loker" method="get" role="search">
        <div className="search-field">
          <span className="search-field__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg>
          </span>
          <label className="sr-only" htmlFor="hero-job-query">Posisi atau perusahaan</label>
          <AutocompleteInput
            className="search-field__autocomplete"
            id="hero-job-query"
            label="Posisi atau perusahaan"
            name="q"
            options={jobSuggestions}
            placeholder="Posisi atau perusahaan"
            value={query}
            onChange={setQuery}
            onSelect={(option) => setQuery(option.value)}
          />
        </div>
        <div className="search-field search-field--location">
          <span className="search-field__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
          </span>
          <label className="sr-only" htmlFor="hero-job-location">Lokasi</label>
          <AutocompleteInput
            className="search-field__autocomplete"
            id="hero-job-location"
            label="Lokasi"
            name="lokasi"
            options={locationSuggestions}
            placeholder="Kabupaten/kota atau provinsi"
            value={location}
            onChange={setLocation}
            onSelect={(option) => setLocation(option.value)}
          />
        </div>
        <button className="button button--search" type="submit">
          Cari Lowongan
          <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h11M11 5l5 5-5 5" /></svg>
        </button>
      </form>

      {(query || location) && (
        <section className="hero-search-results" aria-live="polite" aria-label="Hasil pencarian langsung">
          <div className="hero-search-results__heading">
            <strong>{matches.length} lowongan contoh cocok</strong>
            <Link href={resultsHref}>Lihat semua hasil →</Link>
          </div>
          {matches.length === 0 ? (
            <p>Belum ada lowongan contoh yang cocok. Coba kata kunci atau lokasi lain.</p>
          ) : (
            matches.slice(0, 4).map((job) => (
              <Link className="hero-search-result" href={`/loker/${job.slug}`} key={job.id}>
                <span>
                  <strong>{job.title}</strong>
                  <small>{job.companyName} · {job.locationLabel}</small>
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            ))
          )}
        </section>
      )}
    </div>
  );
}
