import { IsNotEmpty } from 'class-validator';

export class SendLogDto {
    @IsNotEmpty({ message: 'Message is required' })
    message: string;
}
