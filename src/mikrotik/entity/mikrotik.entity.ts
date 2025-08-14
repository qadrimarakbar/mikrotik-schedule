import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity('mikrotik_client_disconnect')
export class MikrotikEntity {
    @PrimaryColumn()
    id: number;

    @Column()
    mikrotik_id: string;

    @Column()
    name: string;

    @Column({ name: 'last_send', type: 'datetime' })
    last_send: Date;

    @Column()
    is_used: number;
}


@Entity('mikrotik_admin')
export class MikrotikAdminEntity {
    @PrimaryColumn()
    id: number;

    @Column()
    name: string;

    @Column()
    phone: string;

    @Column()
    is_active: number;
}