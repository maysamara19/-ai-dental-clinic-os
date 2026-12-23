/**
 * Provider-agnostic messaging channel adapter interface.
 * Supports simulated mode today and official Meta APIs / future Voice AI later.
 */

export type ChannelType = 'simulated' | 'whatsapp' | 'instagram' | 'messenger' | 'voice';

export interface OutboundMessageRequest {
  clinicId: string;
  conversationId: string;
  recipientRef: string;
  body: string;
  isMarketing: boolean;
  hasPatientConsent: boolean;
  isOptedOut: boolean;
}

export interface OutboundMessageResult {
  accepted: boolean;
  mode: 'simulated' | 'official';
  externalMessageId: string | null;
  reason?: string;
}

export interface MessageChannelAdapter {
  readonly channel: ChannelType;
  readonly mode: 'simulated' | 'official';
  send(request: OutboundMessageRequest): Promise<OutboundMessageResult>;
}

/**
 * Honest simulated adapter used until official provider credentials & Meta
 * business verification are completed. Never claims real delivery.
 */
export class SimulatedChannelAdapter implements MessageChannelAdapter {
  readonly channel: ChannelType;
  readonly mode = 'simulated' as const;

  constructor(channel: ChannelType = 'simulated') {
    this.channel = channel;
  }

  async send(request: OutboundMessageRequest): Promise<OutboundMessageResult> {
    if (request.isOptedOut) {
      return { accepted: false, mode: 'simulated', externalMessageId: null, reason: 'opted_out' };
    }
    if (request.isMarketing && !request.hasPatientConsent) {
      return {
        accepted: false,
        mode: 'simulated',
        externalMessageId: null,
        reason: 'missing_marketing_consent',
      };
    }
    return {
      accepted: true,
      mode: 'simulated',
      externalMessageId: `sim-${Date.now()}`,
      reason: 'stored_locally_not_sent_to_external_provider',
    };
  }
}
