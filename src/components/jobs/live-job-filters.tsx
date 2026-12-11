"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AutocompleteInput } from "@/components/jobs/autocomplete-input";
import {
  dummyJobs,
  employmentLabels,
  jobIndustries,
  workModeLabels,
} from "@/lib/data/dummy-jobs";
import {
  getRegencyName,
  indonesiaProvinces,
  indonesiaRegencies,
} from "@/lib/data/indonesia-regions";
import {
  getSearchSuggestions,
  type SearchSuggestion,
} from "@/lib/data/search-suggestions";
import type { EmploymentType, WorkMode } from "@/types/job";

export type JobFilterValues = {
  query: string;
  location: string;
  provinceCode: string;
  regencyCode: string;
  regencyText: string;
  districtCode: string;
  districtText: string;
  industry: string;
  employment: EmploymentType | "";
  workMode: WorkMode | "";
  minimumSalary: string;
};

type DistrictOption = SearchSuggestion & { regencyId: string };

const jobSearchSuggestions: SearchSuggestion[] = [
  ...dummyJobs.map((job) => ({
    value: job.title,
    label: job.title,
    description: job.companyName,
    searchText: job.locationLabel,
  })),
  ...jobIndustries.map((industry) => ({
    value: industry,
    label: industry,
    description: "Bidang industri",
  })),
];

const allLocationSuggestions: SearchSuggestion[] = [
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

function filtersFromSearch(search: string): JobFilterValues {
  const params = new URLSearchParams(search);
  const regencyCode = params.get("kabupaten") ?? "";
  const selectedRegency = indonesiaRegencies.find(({ id }) => id === regencyCode);

  return {
    query: params.get("q") ?? "",
    location: params.get("lokasi") ?? "",
    provinceCode: params.get("provinsi") ?? selectedRegency?.provinceId ?? "",
    regencyCode,
    regencyText: regencyCode
      ? getRegencyName(regencyCode) ?? ""
      : params.get("kabupaten_q") ?? "",
    districtCode: params.get("kecamatan") ?? "",
    districtText: params.get("kecamatan_q") ?? "",
    industry: params.get("industri") ?? "",
    employment: (params.get("tipe") ?? "") as EmploymentType | "",
    workMode: (params.get("mode") ?? "") as WorkMode | "",
    minimumSalary: params.get("gaji_min") ?? "",
  };
}

function toSearchParams(filters: JobFilterValues): URLSearchParams {
  const params = new URLSearchParams();
  const values: [string, string][] = [
    ["q", filters.query],
    ["lokasi", filters.location],
    ["provinsi", filters.provinceCode],
    ["industri", filters.industry],
    ["tipe", filters.employment],
    ["mode", filters.workMode],
    ["gaji_min", filters.minimumSalary],
  ];

  for (const [key, value] of values) {
    if (value) params.set(key, value);
  }
  if (filters.regencyCode) {
    params.set("kabupaten", filters.regencyCode);
  } else if (filters.regencyText.trim()) {
    params.set("kabupaten_q", filters.regencyText.trim());
  }
  if (filters.districtCode) {
    params.set("kecamatan", filters.districtCode);
  } else if (filters.districtText.trim()) {
    params.set("kecamatan_q", filters.districtText.trim());
  }
  return params;
}

function sameFilters(left: JobFilterValues, right: JobFilterValues): boolean {
  return Object.keys(left).every((key) => {
    const filterKey = key as keyof JobFilterValues;
    return left[filterKey] === right[filterKey];
  });
}

function salaryOptions() {
  return [
    ["", "Tanpa batas"],
    ["3000000", "Rp 3 juta"],
    ["5000000", "Rp 5 juta"],
    ["7000000", "Rp 7 juta"],
    ["9000000", "Rp 9 juta"],
  ];
}

export function LiveJobFilters({
  initialValues,
}: {
  initialValues: JobFilterValues;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const [filters, setFilters] = useState(initialValues);
  const [districts, setDistricts] = useState<DistrictOption[]>([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);
  const [districtsError, setDistrictsError] = useState(false);
  const appliedSearchRef = useRef<string | null>(null);

  useEffect(() => {
    if (appliedSearchRef.current === search) return;
    const nextFilters = filtersFromSearch(search);
    setFilters((current) => {
      if (nextFilters.districtCode && current.districtCode === nextFilters.districtCode) {
        nextFilters.districtText = current.districtText;
      }
      return sameFilters(current, nextFilters) ? current : nextFilters;
    });
    appliedSearchRef.current = search;
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = toSearchParams(filters);
      const query = params.toString();
      const currentUrl = search ? `/loker?${search}` : "/loker";
      const nextUrl = query ? `/loker?${query}` : "/loker";
      if (currentUrl !== nextUrl) {
        router.replace(nextUrl, { scroll: false });
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters, router, search]);

  useEffect(() => {
    if (!filters.regencyCode) {
      return;
    }

    let active = true;
    import("@/lib/data/regions/districts.json")
      .then(({ default: data }) => {
        if (!active) return;
        const options = data.districts
          .filter((district) => district.regencyId === filters.regencyCode)
          .map((district) => ({
            value: district.id,
            label: district.name,
            description: indonesiaRegencies.find(({ id }) => id === district.regencyId)?.name,
            searchText: district.id,
            regencyId: district.regencyId,
          }));
        setDistricts(options);
        if (filters.districtCode) {
          const selectedDistrict = options.find(({ value }) => value === filters.districtCode);
          if (selectedDistrict) {
            setFilters((current) =>
              current.districtCode === selectedDistrict.value
                ? { ...current, districtText: selectedDistrict.label }
                : current,
            );
          }
        }
        setDistrictsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setDistrictsError(true);
        setDistrictsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters.regencyCode, filters.districtCode]);

  function update<K extends keyof JobFilterValues>(key: K, value: JobFilterValues[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function changeRegencyText(value: string) {
    setFilters((current) => ({
      ...current,
      regencyCode: "",
      regencyText: value,
      districtCode: "",
      districtText: "",
    }));
    setDistricts([]);
    setDistrictsError(false);
    setDistrictsLoading(false);
  }

  function changeDistrictText(value: string) {
    setFilters((current) => ({
      ...current,
      districtCode: "",
      districtText: value,
    }));
  }

  const availableRegencies = filters.provinceCode
    ? indonesiaRegencies.filter(({ provinceId }) => provinceId === filters.provinceCode)
    : indonesiaRegencies;
  const regencySuggestions = availableRegencies.map((regency) => ({
    value: regency.id,
    label: regency.name,
    description: indonesiaProvinces.find(({ id }) => id === regency.provinceId)?.name,
    searchText: regency.id,
  }));
  const visibleDistricts = getSearchSuggestions(districts, filters.districtText);

  return (
    <form action="/loker" method="get" className="filter-form">
      <label className="filter-form__field">
        <span>Posisi atau perusahaan</span>
        <AutocompleteInput
          id="filter-query"
          label="Posisi atau perusahaan"
          name="q"
          options={jobSearchSuggestions}
          placeholder="Contoh: teknisi"
          value={filters.query}
          onChange={(value) => update("query", value)}
          onSelect={(option) => update("query", option.value)}
        />
      </label>
      <label className="filter-form__field">
        <span>Kota atau lokasi</span>
        <AutocompleteInput
          id="filter-location"
          label="Kota atau lokasi"
          name="lokasi"
          options={allLocationSuggestions}
          placeholder="Contoh: Bandung"
          value={filters.location}
          onChange={(value) => update("location", value)}
          onSelect={(option) => update("location", option.value)}
        />
      </label>
      <label className="filter-form__field">
        <span>Provinsi</span>
        <select
          name="provinsi"
          value={filters.provinceCode}
          onChange={(event) => {
            const provinceCode = event.currentTarget.value;
            setFilters((current) => ({
              ...current,
              provinceCode,
              regencyCode: "",
              regencyText: "",
              districtCode: "",
              districtText: "",
            }));
            setDistricts([]);
            setDistrictsError(false);
            setDistrictsLoading(false);
          }}
        >
          <option value="">Semua provinsi</option>
          {indonesiaProvinces.map((province) => (
            <option value={province.id} key={province.id}>{province.name}</option>
          ))}
        </select>
      </label>
      <div className="filter-form__field">
        <label htmlFor="filter-regency">Kabupaten/kota</label>
        <AutocompleteInput
          id="filter-regency"
          label="Kabupaten atau kota"
          options={regencySuggestions}
          placeholder={filters.provinceCode ? "Cari kabupaten/kota" : "Pilih atau cari wilayah"}
          value={filters.regencyText}
          onChange={changeRegencyText}
          onSelect={(option) => {
            const regency = indonesiaRegencies.find(({ id }) => id === option.value);
            if (!regency) return;
            setDistrictsLoading(true);
            setFilters((current) => ({
              ...current,
              provinceCode: regency.provinceId,
              regencyCode: regency.id,
              regencyText: regency.name,
              districtCode: "",
              districtText: "",
            }));
          }}
        />
        {filters.regencyCode
          ? <input name="kabupaten" type="hidden" value={filters.regencyCode} />
          : <input name="kabupaten_q" type="hidden" value={filters.regencyText} />}
      </div>
      <div className="filter-form__field">
        <label htmlFor="filter-district">Kecamatan</label>
        <AutocompleteInput
          id="filter-district"
          label="Kecamatan"
          options={visibleDistricts}
          placeholder={filters.regencyCode ? "Cari kecamatan" : "Pilih kabupaten/kota dulu"}
          value={filters.districtText}
          disabled={!filters.regencyCode || districtsLoading || districtsError}
          onChange={changeDistrictText}
          onSelect={(option) => {
            const district = districts.find(({ value }) => value === option.value);
            if (!district) return;
            setFilters((current) => ({
              ...current,
              districtCode: district.value,
              districtText: district.label,
            }));
          }}
        />
        {filters.districtCode
          ? <input name="kecamatan" type="hidden" value={filters.districtCode} />
          : <input name="kecamatan_q" type="hidden" value={filters.districtText} />}
        {districtsLoading && <small className="filter-form__hint">Memuat daftar kecamatan…</small>}
        {districtsError && (
          <small className="filter-form__error" role="alert">
            Daftar kecamatan gagal dimuat dari data lokal.
          </small>
        )}
      </div>
      <label className="filter-form__field">
        <span>Bidang industri</span>
        <select name="industri" value={filters.industry} onChange={(event) => update("industry", event.currentTarget.value)}>
          <option value="">Semua bidang</option>
          {jobIndustries.map((industry) => (
            <option value={industry} key={industry}>{industry}</option>
          ))}
        </select>
      </label>
      <label className="filter-form__field">
        <span>Tipe kerja</span>
        <select
          name="tipe"
          value={filters.employment}
          onChange={(event) => update("employment", event.currentTarget.value as EmploymentType | "")}
        >
          <option value="">Semua tipe</option>
          {(Object.keys(employmentLabels) as EmploymentType[]).map((code) => (
            <option value={code} key={code}>{employmentLabels[code]}</option>
          ))}
        </select>
      </label>
      <label className="filter-form__field">
        <span>Mode kerja</span>
        <select
          name="mode"
          value={filters.workMode}
          onChange={(event) => update("workMode", event.currentTarget.value as WorkMode | "")}
        >
          <option value="">Semua mode</option>
          {(Object.keys(workModeLabels) as WorkMode[]).map((code) => (
            <option value={code} key={code}>{workModeLabels[code]}</option>
          ))}
        </select>
      </label>
      <label className="filter-form__field">
        <span>Gaji minimum per bulan</span>
        <select name="gaji_min" value={filters.minimumSalary} onChange={(event) => update("minimumSalary", event.currentTarget.value)}>
          {salaryOptions().map(([value, label]) => (
            <option value={value} key={value}>{label}</option>
          ))}
        </select>
      </label>
      <p className="filter-form__hint" role="status">
        Hasil diperbarui otomatis saat Anda mengetik atau memilih filter.
      </p>
      <button className="button button--accent filter-submit" type="submit">Terapkan Filter</button>
    </form>
  );
}
