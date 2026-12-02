import { Gender } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsUUID,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const WEIGHT_HINT = 'წონა კილოგრამებში ჩაწერეთ, მაგ. 3.2';
const HEIGHT_HINT = 'სიგრძე სანტიმეტრებში ჩაწერეთ, მაგ. 50';

export class CreateChildDto {
  @IsString() @IsNotEmpty({ message: 'შეიყვანეთ ბავშვის სახელი' }) @MaxLength(50)
  firstName!: string;

  @IsOptional() @IsString() @MaxLength(50)
  lastName?: string;

  @Type(() => Date)
  @IsDate({ message: 'დაბადების თარიღი არასწორია' })
  birthDate!: Date;

  @IsOptional() @IsEnum(Gender)
  gender?: Gender;

  /** ატვირთული ფაილის id — `/media/avatar` აბრუნებს */
  @IsOptional() @IsUUID()
  avatarAssetId?: string;

  /** ორსულობის კვირა დაბადებისას — 22-დან 45-მდე მედიცინურად რეალურია */
  @IsOptional() @Type(() => Number) @IsInt() @Min(22) @Max(45)
  gestationalWeek?: number;

  @IsOptional() @Type(() => Number) @IsNumber()
  @Min(0.3, { message: WEIGHT_HINT }) @Max(30, { message: WEIGHT_HINT })
  birthWeight?: number;

  @IsOptional() @Type(() => Number) @IsNumber()
  @Min(20, { message: HEIGHT_HINT }) @Max(150, { message: HEIGHT_HINT })
  birthHeight?: number;

  /**
   * ძველი აპლიკაციის ველები (დედა/მამა) — აღარ ინახება, სერვერი ყრის.
   * მხოლოდ იმიტომაა აქ, რომ ძველმა ვერსიამ შეცდომა არ მიიღოს.
   */
  @IsOptional() motherFirstName?: unknown;
  @IsOptional() motherLastName?: unknown;
  @IsOptional() motherBirthDate?: unknown;
  @IsOptional() fatherFirstName?: unknown;
  @IsOptional() fatherLastName?: unknown;
  @IsOptional() fatherBirthDate?: unknown;

  @IsOptional() @IsString() @MaxLength(1000)
  notes?: string;
}

export class UpdateChildDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(50)
  firstName?: string;

  @IsOptional() @IsString() @MaxLength(50)
  lastName?: string;

  @IsOptional() @Type(() => Date) @IsDate()
  birthDate?: Date;

  @IsOptional() @Type(() => Number) @IsInt() @Min(22) @Max(45)
  gestationalWeek?: number;

  /**
   * ძველი აპლიკაციის ველები (დედა/მამა) — აღარ ინახება, სერვერი ყრის.
   * მხოლოდ იმიტომაა აქ, რომ ძველმა ვერსიამ შეცდომა არ მიიღოს.
   */
  @IsOptional() motherFirstName?: unknown;
  @IsOptional() motherLastName?: unknown;
  @IsOptional() motherBirthDate?: unknown;
  @IsOptional() fatherFirstName?: unknown;
  @IsOptional() fatherLastName?: unknown;
  @IsOptional() fatherBirthDate?: unknown;

  @IsOptional() @IsEnum(Gender)
  gender?: Gender;

  /** ატვირთული ფაილის id — `/media/avatar` აბრუნებს */
  @IsOptional() @IsUUID()
  avatarAssetId?: string;

  @IsOptional() @Type(() => Number) @IsNumber()
  @Min(0.3, { message: WEIGHT_HINT }) @Max(30, { message: WEIGHT_HINT })
  birthWeight?: number;

  @IsOptional() @Type(() => Number) @IsNumber()
  @Min(20, { message: HEIGHT_HINT }) @Max(150, { message: HEIGHT_HINT })
  birthHeight?: number;

  @IsOptional() @IsString() @MaxLength(1000)
  notes?: string;
}
