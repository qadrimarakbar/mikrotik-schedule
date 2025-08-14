import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { MikrotikService } from '../mikrotik/mikrotik.service';

@Injectable()
export class MikrotikSchedulerService {
    constructor(private readonly mikrotikService: MikrotikService) { }

    @Cron(CronExpression.EVERY_MINUTE)
    // @Cron('*/2 * * * *')
    async handleCron() {
        await this.mikrotikService.run();
    }
}
