import type { EmploymentType } from "@/types/job";

export type MinimumWageReference = {
  readonly year: 2026;
  readonly cityCode?: string;
  readonly provinceCode: string;
  readonly type: "UMK" | "UMP";
  readonly monthlyAmount: number;
  readonly decree: string;
  readonly sourceUrl: string;
};

export const minimumWageReferences: readonly MinimumWageReference[] = [
  {
    year: 2026,
    cityCode: "32.73",
    provinceCode: "32",
    type: "UMK",
    monthlyAmount: 4737678,
    decree: "Keputusan Gubernur Jawa Barat Nomor 561.7/Kep.862-Kesra/2025",
    sourceUrl: "https://jdih.jabarprov.go.id/page/eksekusi_download/32/2025kg00320862.pdf",
  },
  {
    year: 2026,
    cityCode: "35.78",
    provinceCode: "35",
    type: "UMK",
    monthlyAmount: 5288796,
    decree: "Keputusan Gubernur Jawa Timur Nomor 100.3.3.1/937/013/2025",
    sourceUrl: "https://jdih.jatimprov.go.id",
  },
  {
    year: 2026,
    cityCode: "64.72",
    provinceCode: "64",
    type: "UMK",
    monthlyAmount: 3983882,
    decree: "Keputusan Gubernur Kalimantan Timur Nomor 100.3.3.1/K.500/2025",
    sourceUrl: "https://jdih.kaltimprov.go.id",
  },
  {
    year: 2026,
    provinceCode: "31",
    type: "UMP",
    monthlyAmount: 5729876,
    decree: "Keputusan Gubernur DKI Jakarta Nomor 1142 Tahun 2025",
    sourceUrl: "https://jdih.jakarta.go.id",
  },
  {
    year: 2026,
    cityCode: "12.71",
    provinceCode: "12",
    type: "UMK",
    monthlyAmount: 4335198,
    decree: "Keputusan Gubernur Sumatera Utara Nomor 188.44/908/KPTS/2025",
    sourceUrl: "https://jdih.sumutprov.go.id",
  },
  {
    year: 2026,
    cityCode: "73.71",
    provinceCode: "73",
    type: "UMK",
    monthlyAmount: 4148179,
    decree: "Keputusan Gubernur Sulawesi Selatan Nomor 2142/XII Tahun 2025",
    sourceUrl: "https://jdih.sulselprov.go.id",
  },
  {
    year: 2026,
    cityCode: "34.71",
    provinceCode: "34",
    type: "UMK",
    monthlyAmount: 2827593,
    decree: "Keputusan Gubernur Daerah Istimewa Yogyakarta Nomor 443 Tahun 2025",
    sourceUrl: "https://nakertrans.jogjaprov.go.id",
  },
  {
    year: 2026,
    cityCode: "51.71",
    provinceCode: "51",
    type: "UMK",
    monthlyAmount: 3499878.78,
    decree: "Keputusan Gubernur Bali Nomor 1021/03-M/HK/2025",
    sourceUrl: "https://www.baliprov.go.id",
  },
];

export function getMinimumWageReference(
  cityCode: string,
  provinceCode: string,
): MinimumWageReference | undefined {
  return (
    minimumWageReferences.find(
      (reference) => reference.type === "UMK" && reference.cityCode === cityCode,
    ) ??
    minimumWageReferences.find(
      (reference) => reference.type === "UMP" && reference.provinceCode === provinceCode,
    )
  );
}

export type SalaryComparison =
  | { readonly status: "NOT_COMPARABLE" }
  | { readonly status: "NO_SALARY" }
  | { readonly status: "NO_REFERENCE" }
  | {
      readonly status: "BELOW" | "AT_OR_ABOVE" | "CROSSES";
      readonly reference: MinimumWageReference;
      readonly salaryMin: number;
      readonly salaryMax: number;
    };

export function compareMonthlySalaryToMinimumWage({
  employmentType,
  salaryMin,
  salaryMax,
  cityCode,
  provinceCode,
}: {
  readonly employmentType: EmploymentType;
  readonly salaryMin?: number;
  readonly salaryMax?: number;
  readonly cityCode: string;
  readonly provinceCode: string;
}): SalaryComparison {
  if (employmentType !== "FULL_TIME" && employmentType !== "CONTRACT") {
    return { status: "NOT_COMPARABLE" };
  }

  if (salaryMin === undefined || salaryMax === undefined) {
    return { status: "NO_SALARY" };
  }

  const reference = getMinimumWageReference(cityCode, provinceCode);

  if (!reference) {
    return { status: "NO_REFERENCE" };
  }

  if (salaryMax < reference.monthlyAmount) {
    return { status: "BELOW", reference, salaryMin, salaryMax };
  }

  if (salaryMin >= reference.monthlyAmount) {
    return { status: "AT_OR_ABOVE", reference, salaryMin, salaryMax };
  }

  return { status: "CROSSES", reference, salaryMin, salaryMax };
}
