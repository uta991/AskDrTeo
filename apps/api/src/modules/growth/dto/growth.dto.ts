import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const WEIGHT = 'წონა უნდა იყოს 0.5-დან 60 კგ-მდე';
const HEIGHT = 'სიმაღლე უნდა იყოს 20-დან 200 სმ-მდე';
const HEAD = 'თავის გარშემოწერილობა უნდა იყოს 20-დან 70 სმ-მდე';

export class CreateGrowthEntryDto {
  @IsDateString({}, { message: 'მიუთითეთ გაზომვის თარიღი' })
  measuredAt!: string;

  // ზღვრები აშკარა შეცდომას იჭერს: 0.3 კგ ან 60 კგ ბავშვის წონა არ არის
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0.5, { message: WEIGHT }) @Max(60, { message: WEIGHT })
  weightKg?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(20, { message: HEIGHT }) @Max(200, { message: HEIGHT })
  heightCm?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(20, { message: HEAD }) @Max(70, { message: HEAD })
  headCm?: number;

  @IsOptional() @IsString() @MaxLength(300)
  note?: string;
}
