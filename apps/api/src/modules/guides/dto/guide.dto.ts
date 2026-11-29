import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsHexColor,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class ToggleChecklistDto {
  @IsString() @MaxLength(50)
  itemKey!: string;

  @IsBoolean()
  done!: boolean;
}

/** მშობლის მხარეს ხატულების სია — სხვა სახელი ვერ დაიხატება. */
export const GUIDE_ICONS = [
  'baby', 'nutrition', 'sleep', 'traveler', 'sos', 'pill', 'thermometer', 'head', 'chart', 'syringe', 'play', 'syrup',
] as const;

export class CreateGuideDto {
  @IsString() @MinLength(2) @MaxLength(120)
  title!: string;

  /** ლათინური, პატარა ასოები და ტირე — მისამართში ჩანს */
  @IsOptional() @IsString() @Matches(/^[a-z0-9-]{2,60}$/, { message: 'slug: ლათინური ასოები, ციფრები და ტირე' })
  slug?: string;

  @IsString() @MaxLength(2000)
  intro!: string;

  @IsOptional() @IsString() @Matches(new RegExp(`^(${GUIDE_ICONS.join('|')})$`), { message: 'უცნობი ხატულა' })
  icon?: string;

  @IsOptional() @IsHexColor()
  accentColor?: string;

  @IsOptional() @IsBoolean()
  collapsible?: boolean;

  /** null — პაკეტში შედის; რიცხვი თეთრებში — ცალკე იყიდება */
  @IsOptional() @IsInt() @Min(0)
  priceMinor?: number | null;

  @IsOptional() @IsString() @MaxLength(60)
  videoCategorySlug?: string | null;

  @IsOptional() @IsBoolean()
  isPublished?: boolean;

  @IsOptional() @IsInt()
  sortOrder?: number;
}

export class UpdateGuideDto extends CreateGuideDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120)
  declare title: string;

  @IsOptional() @IsString() @MaxLength(2000)
  declare intro: string;
}

export class GuideCardDto {
  @IsString() @MinLength(1) @MaxLength(200)
  title!: string;

  @IsOptional() @IsString() @MaxLength(120)
  meta?: string | null;

  @IsString() @MaxLength(20000)
  body!: string;
}

export class UpdateGuideCardDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(200)
  title?: string;

  @IsOptional() @IsString() @MaxLength(120)
  meta?: string | null;

  @IsOptional() @IsString() @MaxLength(20000)
  body?: string;
}

export class ReorderDto {
  @IsArray() @ArrayMaxSize(200) @IsString({ each: true })
  ids!: string[];
}

class ChecklistItemDto {
  @IsOptional() @IsString() @MaxLength(50)
  key?: string;

  @IsString() @MinLength(1) @MaxLength(300)
  label!: string;

  @IsOptional() @IsString() @MaxLength(500)
  hint?: string;
}

class ChecklistGroupDto {
  @IsOptional() @IsString() @MaxLength(50)
  key?: string;

  @IsString() @MinLength(1) @MaxLength(200)
  title!: string;

  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => ChecklistItemDto)
  items!: ChecklistItemDto[];
}

export class ChecklistDto {
  @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => ChecklistGroupDto)
  groups!: ChecklistGroupDto[];
}

class VaccineDto {
  @IsOptional() @IsString() @MaxLength(50)
  key?: string;

  @IsString() @MinLength(1) @MaxLength(200)
  name!: string;

  @IsString() @MaxLength(1000)
  note!: string;
}

export class VaccinesDto {
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => VaccineDto)
  vaccines!: VaccineDto[];
}
