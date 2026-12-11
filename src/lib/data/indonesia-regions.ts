import regionIndex from "./regions/provinces-regencies.json";

export type IndonesianProvince = (typeof regionIndex.provinces)[number];
export type IndonesianRegency = (typeof regionIndex.regencies)[number];
export type IndonesianDistrict = {
  id: string;
  regencyId: string;
  name: string;
};

export const indonesiaProvinces = regionIndex.provinces;
export const indonesiaRegencies = regionIndex.regencies;
export const regionDataUpdatedAt = regionIndex.updatedAt;

export function getRegencyName(regencyId: string): string | undefined {
  return indonesiaRegencies.find((regency) => regency.id === regencyId)?.name;
}
