import type { ShotEvent, ConnectionStatus, ESP32Incoming, PhoneOutgoing } from './types';

export class ESP32Connection {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private manualClose = false;

  constructor(
    private url: string,
    private onShot: (shot: ShotEvent) => void,
    private onStatus: (status: ConnectionStatus) => void,
    private onEmpty: () => void
  ) {}

  connect() {
    this.manualClose = false;
    this.onStatus('connecting');
    
    try {
      this.ws = new WebSocket(this.url);
    } catch {
      this.onStatus('error');
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => this.onStatus('connected');

    this.ws.onmessage = (ev) => {
      try {
        const msg: ESP32Incoming = JSON.parse(ev.data);
        if (msg.type === 'shot') {
          this.onShot({ damage: msg.damage, self: msg.self });
        } else if (msg.type === 'empty') {
          this.onEmpty();
        }
      } catch (e) {
        console.warn('Bad ESP32 message:', ev.data, e);
      }
    };

    this.ws.onclose = () => {
      this.onStatus('disconnected');
      if (!this.manualClose) this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      this.onStatus('error');
      // onclose will trigger after onerror, handling the reconnect
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    // Check again in 3 seconds
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  sendLoadData(live: number, blank: number) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      const payload: PhoneOutgoing = { type: 'load', live, blank };
      this.ws.send(JSON.stringify(payload));
    }
  }

  disconnect() {
    this.manualClose = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}