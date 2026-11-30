import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

/** ვის ეხება — კონტაქტების სიაც და გაგზავნაც ერთ ფილტრს იყენებს. */
export class AudienceDto {
  /** პაკეტი: ყველა / ფასიანი / უფასო */
  @IsOptional() @IsIn(['all', 'paid', 'free'])
  plan?: 'all' | 'paid' | 'free';

  /** ბავშვის ასაკი თვეებში — თუ ერთ-ერთი ბავშვი მაინც ჯდება დიაპაზონში */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(240)
  minAgeMonths?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(240)
  maxAgeMonths?: number;
}

export class ContactsQueryDto extends AudienceDto {
  /** თანხმობა: ყველა კონტაქტი / მხოლოდ თანხმობის მქონე */
  @IsOptional() @IsIn(['all', 'yes', 'no'])
  consent?: 'all' | 'yes' | 'no';

  /** სახელი, გვარი ან ნომერი */
  @IsOptional() @IsString() @MaxLength(80)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  search?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;
}

export class CampaignDto {
  @IsString() @MinLength(2) @MaxLength(600)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  body!: string;

  @ValidateNested() @Type(() => AudienceDto)
  audience!: AudienceDto;
}
