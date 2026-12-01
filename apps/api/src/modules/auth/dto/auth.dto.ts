import { OtpPurpose } from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

// მინიმუმ 8 სიმბოლო, ერთი ასო და ერთი ციფრი
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const PASSWORD_MSG = 'პაროლი უნდა შეიცავდეს მინიმუმ 8 სიმბოლოს, ასოს და ციფრს';

export class RegisterDto {
  @IsString() @IsNotEmpty({ message: 'სახელი სავალდებულოა' }) @MaxLength(50)
  firstName!: string;

  @IsString() @IsNotEmpty({ message: 'გვარი სავალდებულოა' }) @MaxLength(50)
  lastName!: string;

  @IsEmail({}, { message: 'ელ. ფოსტა არასწორია' })
  email!: string;

  @IsString() @IsNotEmpty({ message: 'ტელეფონი სავალდებულოა' })
  phone!: string;

  @Matches(PASSWORD_RE, { message: PASSWORD_MSG })
  password!: string;

  @IsBoolean()
  acceptedTerms!: boolean;

  /** სიახლეები და მილოცვები SMS-ით — არჩევითი */
  @IsOptional() @IsBoolean()
  marketingConsent?: boolean;

  /**
   * SMS-ით მიღებული კოდი.
   *
   * თუ მითითებულია, ანგარიში მაშინვე აქტიურდება და ტოკენები ბრუნდება —
   * ცალკე დასადასტურებელი ნაბიჯი აღარ არის. გამოტოვებისას ძველი,
   * ორნაბიჯიანი ნაკადი მუშაობს.
   */
  @IsOptional() @IsString() @Length(4, 8, { message: 'კოდი არასწორია' })
  code?: string;

  @IsOptional() @IsString()
  deviceId?: string;
}

export class SendPhoneCodeDto {
  @IsString() @IsNotEmpty({ message: 'ტელეფონი სავალდებულოა' })
  phone!: string;
}

export class VerifyLoginCodeDto {
  @IsUUID()
  challengeId!: string;

  @IsString() @Length(4, 8, { message: 'კოდი არასწორია' })
  code!: string;

  /** true — 30 დღე ამ მოწყობილობაზე კოდი აღარ იკითხება */
  @IsOptional() @IsBoolean()
  rememberDevice?: boolean;
}

export class ResendLoginCodeDto {
  @IsUUID()
  challengeId!: string;
}

export class LoginDto {
  /** ელ. ფოსტა ან ტელეფონი — ერთი ველი, როგორც დიზაინშია. */
  @IsString() @IsNotEmpty({ message: 'შეიყვანეთ ელ. ფოსტა ან ტელეფონი' })
  identifier!: string;

  @IsString() @IsNotEmpty({ message: 'შეიყვანეთ პაროლი' })
  password!: string;

  @IsOptional() @IsString()
  deviceId?: string;

  /** ნდობის ტოკენი წინა შესვლიდან — ასეთ მოწყობილობაზე კოდი აღარ იგზავნება */
  @IsOptional() @IsString()
  deviceToken?: string;
}

export class VerifyOtpDto {
  @IsString() @IsNotEmpty()
  destination!: string;

  @IsString() @Length(4, 8, { message: 'კოდი არასწორია' })
  code!: string;

  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}

export class ResendOtpDto {
  @IsString() @IsNotEmpty()
  destination!: string;

  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}

export class RefreshDto {
  @IsString() @IsNotEmpty()
  refreshToken!: string;
}

export class ForgotPasswordDto {
  @IsString() @IsNotEmpty()
  identifier!: string;
}

export class ResetPasswordDto {
  /** ის ფოსტა ან ნომერი, რაც `forgot-password`-ზე შეიყვანა */
  @IsOptional() @IsString() @IsNotEmpty()
  identifier?: string;

  /** ძველი სახელი — ძველი აპის ვერსიებისთვის */
  @IsOptional() @IsString() @IsNotEmpty()
  destination?: string;

  @IsString() @Length(4, 8)
  code!: string;

  @Matches(PASSWORD_RE, { message: PASSWORD_MSG })
  newPassword!: string;
}

export class ChangePasswordDto {
  /** Google/Apple-ით შემოსულს პაროლი ჯერ არ აქვს — მაშინ არ მოეთხოვება */
  @IsOptional() @IsString()
  currentPassword?: string;

  @Matches(PASSWORD_RE, { message: PASSWORD_MSG })
  newPassword!: string;
}

export class GoogleAuthDto {
  @IsString() @IsNotEmpty()
  idToken!: string;

  @IsOptional() @IsString()
  deviceId?: string;
}

export class AppleAuthDto {
  @IsString() @IsNotEmpty()
  identityToken!: string;

  /**
   * Apple სახელს მხოლოდ *პირველი* ავტორიზაციისას გვიბრუნებს და მხოლოდ
   * კლიენტს — ტოკენში ის არ არის. ამიტომ აპლიკაცია ცალკე გვიგზავნის.
   * არასანდო მონაცემია: გამოიყენება მხოლოდ ახალი ანგარიშის შესაქმნელად.
   */
  @IsOptional() @IsString() @MaxLength(50)
  firstName?: string;

  @IsOptional() @IsString() @MaxLength(50)
  lastName?: string;

  @IsOptional() @IsString()
  deviceId?: string;
}

export class UpdateProfileDto {
  @IsString() @IsNotEmpty({ message: 'სახელი სავალდებულოა' }) @MaxLength(50)
  firstName!: string;

  @IsString() @IsNotEmpty({ message: 'გვარი სავალდებულოა' }) @MaxLength(50)
  lastName!: string;
}

export class ChangeEmailDto {
  @IsEmail({}, { message: 'ელ. ფოსტა არასწორია' })
  email!: string;

  /** ვისაც პაროლი აქვს, ფოსტის შესაცვლელად უნდა დაადასტუროს */
  @IsOptional() @IsString()
  currentPassword?: string;
}

export class PhoneChangeRequestDto {
  @IsString() @IsNotEmpty({ message: 'ტელეფონი სავალდებულოა' })
  phone!: string;
}

export class PhoneChangeConfirmDto {
  @IsString() @IsNotEmpty()
  phone!: string;

  @IsString() @Length(4, 8, { message: 'კოდი არასწორია' })
  code!: string;
}
