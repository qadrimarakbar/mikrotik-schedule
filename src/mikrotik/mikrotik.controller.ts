import { Body, Controller, Get, Logger, Param, Post } from '@nestjs/common';
import { MikrotikService } from './mikrotik.service';
import { SendLogDto } from './dto/sendlog.dto';

@Controller('mikrotik')
export class MikrotikController {

    private readonly logger = new Logger(MikrotikController.name);

    constructor(private readonly mikrotikService: MikrotikService) { }

    @Get('check')
    async run() {
        return await this.mikrotikService.run();
    }

    @Get('report/connections/:total/:names')
    async report(@Param('total') total: string, @Param('names') names: string) {

        this.logger.debug('Fetching report total: ' + total);

        const thisTotal = parseInt(total, 10);
        let thisNames = names.replace(/\|/g, '\n');

        if (thisTotal > 0) {
            if (thisTotal > 10) {
                thisNames += '...';
            }
            return await this.mikrotikService.sendReportConnections(total, thisNames)
        }

        return { thisTotal, thisNames };
    }

    @Post('send/log/mikrotik')
    async sendLogMikrotik(@Body() body: SendLogDto) {
        return await this.mikrotikService.sendLogMikrotik(body.message);
    }
}
