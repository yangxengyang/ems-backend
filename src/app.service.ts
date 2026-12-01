import { Injectable } from '@nestjs/common';

export interface ServiceInfo {
  service: string;
  version: string;
  status: 'ok';
}

@Injectable()
export class AppService {
  getInfo(): ServiceInfo {
    return {
      service: 'ems-backend',
      version: '1.0.0',
      status: 'ok',
    };
  }
}
