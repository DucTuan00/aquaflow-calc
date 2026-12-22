import { z } from 'zod';
import {
  INPUT_LIMITS,
  PROJECT_NAME_LABEL,
  PROJECT_NAME_MAX_LENGTH,
} from '../constants/defaults';
import type { InputErrors, NumericInputKey, WaterSystemInput } from '../types/waterSystem';

const formatNumber = (value: number) => value.toLocaleString('vi-VN');

function numberField(key: NumericInputKey) {
  const { label, min, max, integer } = INPUT_LIMITS[key];
  const range = `${label} phải từ ${formatNumber(min)} đến ${formatNumber(max)}`;
  const schema = z
    .number({
      error: (issue) =>
        issue.input === null || issue.input === undefined
          ? `Vui lòng nhập ${label.toLowerCase()}`
          : `${label} phải là một số`,
    })
    .min(min, { error: range })
    .max(max, { error: range });
  return integer ? schema.int({ error: `${label} phải là số nguyên` }) : schema;
}

const nameRequired = `Vui lòng nhập ${PROJECT_NAME_LABEL.toLowerCase()}`;

export const waterSystemInputSchema = z.object({
  projectName: z
    .string({ error: nameRequired })
    .trim()
    .min(1, { error: nameRequired })
    .max(PROJECT_NAME_MAX_LENGTH, {
      error: `${PROJECT_NAME_LABEL} tối đa ${PROJECT_NAME_MAX_LENGTH} ký tự`,
    }),
  floors: numberField('floors'),
  basements: numberField('basements'),
  floorHeight: numberField('floorHeight'),
  apartmentsPerFloor: numberField('apartmentsPerFloor'),
  peoplePerApartment: numberField('peoplePerApartment'),
  waterStandard: numberField('waterStandard'),
  kDay: numberField('kDay'),
  kHour: numberField('kHour'),
  undergroundDays: numberField('undergroundDays'),
  roofHours: numberField('roofHours'),
});

export type ValidationResult =
  | { success: true; data: WaterSystemInput }
  | { success: false; errors: InputErrors };

/** Kiểm tra giá trị thô từ form; mỗi trường sai chỉ giữ lỗi đầu tiên. */
export function validateInput(raw: unknown): ValidationResult {
  const parsed = waterSystemInputSchema.safeParse(raw);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }
  const errors: InputErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as keyof WaterSystemInput;
    errors[field] ??= issue.message;
  }
  return { success: false, errors };
}
