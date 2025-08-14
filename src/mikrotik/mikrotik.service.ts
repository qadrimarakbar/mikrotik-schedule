import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { RouterOSAPI } from 'node-routeros';
import { MikrotikAdminEntity, MikrotikEntity } from './entity/mikrotik.entity';
import { In, Repository } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { catchError, firstValueFrom, throwError } from 'rxjs';

@Injectable()
export class MikrotikService {
    private readonly logger = new Logger(MikrotikService.name);

    private readonly conn = new RouterOSAPI({
        host: process.env.MIKROTIK_HOST || '103.79.155.158',
        user: process.env.MIKROTIK_USER || '',
        password: process.env.MIKROTIK_PASS || '',
        port: +(process.env.MIKROTIK_PORT || 8728),
        keepalive: true,
    });

    constructor(
        @InjectRepository(MikrotikEntity)
        private readonly mikrotikRepo: Repository<MikrotikEntity>,

        @InjectRepository(MikrotikAdminEntity)
        private readonly mikrotikAdminRepo: Repository<MikrotikAdminEntity>,

        private readonly httpService: HttpService
    ) { }

    async run() {
        const clientConnections = await this.getInterfaces();
        if (clientConnections.length > 0) {
            await this.prepareSendApiWa(clientConnections);
        }

        return { run: 'done' }
    }

    /**
     * Fungsi utama untuk mengecek interface Mikrotik yang tidak running
     */
    async getInterfaces(): Promise<any[]> {
        try {
            this.logger.log('🔄 Connecting to MikroTik...');
            await this.conn.connect();

            const response = await this.conn.write('/interface/print', [
                '?running=false',
                '.proplist=name,running',
            ]);

            const sorted = response.sort((a, b) => a.name.localeCompare(b.name));

            const results = sorted.map((iface) => ({
                id: iface['.id'],
                name: iface.name,
                running: iface.running,
            }));

            await this.conn.close();

            this.logger.log(`🔄 Fetching running false: ${results.length}`);

            return results;
        } catch (error) {
            const errMsg = '❌ System Tidak Bisa Terhubung ke MikroTik API';
            this.logger.error(errMsg);

            const adminRecords = await this.mikrotikAdminRepo.find({
                where: {
                    is_active: 1,
                },
            });

            for (const adminRecord of adminRecords) {
                await this.sendToApiWa(errMsg, adminRecord.phone);
            }

            return [];
        }
    }

    private async prepareSendApiWa(data: any[]) {

        const delaySendMinutes = +(process.env.WA_DELAY_SEND || 5); // Ensure delaySendMinutes is a number
        const idList = data.map((iface) => iface.id);

        // Get all existing records in one query
        const existingRecords = await this.mikrotikRepo.find({
            where: {
                mikrotik_id: In(idList),
            },
        });

        const now = new Date();
        const existingMap = new Map(existingRecords.map((r) => [r.mikrotik_id, r]));

        let arrSendApi: any[] = [];

        for (const iface of data) {
            const existing = existingMap.get(iface.id);

            if (!existing) {
                const newLog = this.mikrotikRepo.create({
                    mikrotik_id: iface.id,
                    name: iface.name,
                    last_send: now,
                });

                await this.mikrotikRepo.save(newLog);
                // this.logger.debug(`📝 Inserted new iface to DB: ${iface.name}`);
                arrSendApi.push(newLog);
            }
            else if (existing.is_used == 1) {
                const lastSend = existing.last_send instanceof Date
                    ? existing.last_send
                    : new Date(existing.last_send);

                const diffInMinutes = (now.getTime() - lastSend.getTime()) / 60000;

                if (diffInMinutes >= delaySendMinutes) {
                    await this.mikrotikRepo.update({ mikrotik_id: iface.id }, { last_send: now });
                    // this.logger.debug(`♻️ Updated last_send for ${iface.name} (was ${diffInMinutes.toFixed(1)} mins ago)`);
                    arrSendApi.push(existing);
                } else {
                    // this.logger.debug(`✅ iface ${iface.name} already (exists, last_send ${diffInMinutes.toFixed(1)} mins ago)`);
                }
            }
        }

        this.logger.log(`🔄 Send status client is used: ${arrSendApi.length}`);

        let waMessage = '';
        for (const cus of arrSendApi) {
            waMessage += `id: ${cus.mikrotik_id} | name: ${cus.name}\n\n`;
        }

        if (waMessage != '') {

            waMessage = '⚠️ Terdeteksi Connection Lost:\n\n' + waMessage;

            const adminRecords = await this.mikrotikAdminRepo.find({
                where: {
                    is_active: 1,
                },
            });

            for (const adminRecord of adminRecords) {
                await this.sendToApiWa(waMessage, adminRecord.phone);
            }

        }
    }

    async sendReportConnections(total: string, names: string) {

        const message = `⚠️ Terdeteksi Connection Lost:\n\nTotal: ${total}\n\n${names}`;
        const adminRecords = await this.mikrotikAdminRepo.find({
            where: {
                is_active: 1,
            },
        });

        for (const adminRecord of adminRecords) {
            await this.sendToApiWa(message, adminRecord.phone);
        }

        return true;
    }

    private async sendToApiWa(message: string, phone: string) {

        const isWaActive = process.env.WA_ACTIVE || 'no';
        if (isWaActive != 'yes') {
            this.logger.log(`[${phone}][Send Wa Inactive] message: ${message}`);
            return;
        }

        const apiToken = process.env.API_TOKEN;
        const apiUrl = process.env.WA_URL;
        const waSession = process.env.WA_SESSION;

        const data = {
            to: phone,
            message: message,
            sessionId: waSession
        };

        try {
            const response$ = this.httpService.post(
                `${apiUrl}/webhook/sendwa`,
                data,
                {
                    headers: {
                        Authorization: `Bearer ${apiToken}`,
                        'Content-Type': 'application/json',
                    },
                },
            ).pipe(
                catchError((error) => {
                    this.logger.error(`[${phone}] sendToApiWa error: ${error.message}`);
                    return throwError(() => error);
                })
            );

            const response = await firstValueFrom(response$);

            this.logger.log(`[${phone}] sendToApiWa Success: ${response.status} ${response.statusText}`);
            // optional: return response.data
        } catch (error) {
            this.logger.error(`[${phone}] sendToApiWa failed: ${error.message}`);
            // optional: throw new InternalServerErrorException('Failed to send WA');
        }
    }

    async sendLogMikrotik(message: string) {
        const adminRecords = await this.mikrotikAdminRepo.find({
            where: {
                is_active: 1,
            },
        });

        for (const adminRecord of adminRecords) {
            await this.sendToApiWa(message, adminRecord.phone);
        }

        return true;
    }

}
