import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { InboxGateway } from '../gateway/inbox.gateway';
import { QUEUE_OUTBOUND_MESSAGE } from './queues';
import { PersonalZaloService } from '../zalo-personal/zalo-personal.service';
import { PersonalZaloAccountsService } from '../zalo-personal/personal-zalo-accounts.service';
import { access, readFile } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';

export interface OutboundMessageJobData {
  messageId: string;
  conversationId: string;
}

@Processor(QUEUE_OUTBOUND_MESSAGE)
export class OutboundMessageProcessor extends WorkerHost {
  constructor(
    private prisma: PrismaService,
    private gateway: InboxGateway,
    private personalZalo: PersonalZaloService,
    private personalZaloAccounts: PersonalZaloAccountsService,
  ) {
    super();
  }

  /**
   * Tên tệp do nhân viên tải lên có thể bị lỗi font (Unicode NFD/tách dấu — kiểu "LoÌÌp phuÌ")
   * nếu trình duyệt cũ gửi tên chưa chuẩn hoá. Tên tệp dùng làm caption thì thay bằng caption
   * mặc định thay vì gửi chữ lỗi cho khách.
   */
  private cleanCaption(content?: string | null): string | null {
    const trimmed = (content ?? '').trim();
    if (!trimmed) return null;
    const hasFileExtension = /\.(jpe?g|png|gif|webp|bmp|avif|pdf|txt|zip|docx?|xlsx?|pptx?)$/i.test(trimmed);
    if (hasFileExtension && (trimmed.normalize('NFC') !== trimmed || /\u00cc|\u00cc\u0301|\ufffd/.test(trimmed))) {
      return 'Tệp đính kèm';
    }
    return trimmed.normalize('NFC');
  }

  /** Tệp nằm trên server (/uploads/...) — gửi bằng cách đọc file. Trả về null nếu không phải tệp nội bộ. */
  private async serverFileUrl(attachmentUrl: string): Promise<string | null> {
    if (!attachmentUrl.startsWith('/uploads/')) return null;
    const filePath = resolve(process.cwd(), 'uploads', basename(attachmentUrl));
    try {
      await access(filePath);
      return filePath;
    } catch {
      return null;
    }
  }

  /** URL ảnh công khai (https) do admin/AI cung cấp — gửi bằng cách để nền tảng tự tải. */
  private remoteFileUrl(attachmentUrl: string): string | null {
    return /^https?:\/\//i.test(attachmentUrl) ? attachmentUrl : null;
  }

  async process(job: Job<OutboundMessageJobData>) {
    const { messageId, conversationId } = job.data;

    const messageToSend = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { conversation: { include: { customer: true, zaloOA: true } } },
    });
    if (!messageToSend) throw new Error('Không tìm thấy tin nhắn cần gửi');

    let failed = false;
    try {
      const recipientId = messageToSend.conversation.customer.zaloUserId;
      if (!recipientId) throw new Error('Khách hàng chưa có ID trên kênh');
      const channel = messageToSend.conversation.zaloOA;
      // Ảnh AI chọn từ thư viện có thể là URL https công khai, có thể là /uploads/... của server.
      const serverAttachmentPath = messageToSend.attachmentUrl ? await this.serverFileUrl(messageToSend.attachmentUrl) : null;
      const remoteAttachmentUrl = messageToSend.attachmentUrl && !serverAttachmentPath ? this.remoteFileUrl(messageToSend.attachmentUrl) : null;
      if (channel.provider === 'TELEGRAM') {
        const telegramChatId = recipientId.replace(/^telegram:/, '');
        // Telegram không truy cập được file trong /uploads của server (không public) và
        // không hỗ trợ URL nội bộ, nên phải upload tệp bằng multipart thay vì gửi URL.
        const method = messageToSend.type === 'IMAGE' ? 'sendPhoto' : 'sendDocument';
        if (serverAttachmentPath || remoteAttachmentUrl) {
          const form = new FormData();
          form.append('chat_id', telegramChatId);
          const caption = this.cleanCaption(messageToSend.content);
          if (caption) form.append('caption', caption);
          if (serverAttachmentPath) {
            form.append(messageToSend.type === 'IMAGE' ? 'photo' : 'document', new Blob([await readFile(serverAttachmentPath)]), basename(serverAttachmentPath));
          } else {
            // URL https: để Telegram tự tải (không cần tải rồi upload lại).
            const urlField = method === 'sendPhoto' ? 'photo' : 'document';
            form.append(urlField, String(remoteAttachmentUrl));
            if (method === 'sendDocument') form.append('disable_content_type_detection', 'false');
          }
          const response = await fetch(`https://api.telegram.org/bot${channel.accessToken}/${method}`, { method: 'POST', body: form });
          const result: any = await response.json();
          if (!response.ok || !result.ok) throw new Error(result.description || 'Telegram gửi tệp thất bại');
        } else {
          if (messageToSend.attachmentUrl) throw new Error('Không tải được tệp AI gửi (đường dẫn không hợp lệ)');
          const response = await fetch(`https://api.telegram.org/bot${channel.accessToken}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: telegramChatId, text: messageToSend.content }) });
          const result: any = await response.json();
          if (!response.ok || !result.ok) throw new Error(result.description || 'Telegram gửi tin thất bại');
        }
      } else if (channel.provider === 'FACEBOOK') {
        const facebookId = recipientId.replace(/^facebook:/, '');
        // Facebook cũng bắt buộc URL công khai — file /uploads nội bộ không tải được,
        // nên nếu không có URL công khai thì chỉ gửi phần chữ.
        const facebookMessage = remoteAttachmentUrl
          ? { attachment: { type: messageToSend.type === 'IMAGE' ? 'image' : 'file', payload: { url: remoteAttachmentUrl, is_reusable: true } } }
          : { text: messageToSend.content };
        const response = await fetch(`https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(channel.accessToken ?? '')}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recipient: { id: facebookId }, message: facebookMessage, messaging_type: 'RESPONSE' }) });
        const result: any = await response.json();
        if (!response.ok || result.error) throw new Error(result.error?.message || 'Facebook gửi tin thất bại');
      } else {
        const zaloChannel = await this.prisma.zaloOA.findUnique({ where: { id: messageToSend.conversation.zaloOAId }, select: { zaloOaId: true } });
        if (!zaloChannel?.zaloOaId.startsWith('personal-zca-js')) {
          throw new Error('Kênh này chưa có kết nối gửi tin Zalo thật');
        }
        const accountId = zaloChannel.zaloOaId.startsWith('personal-zca-js-') ? zaloChannel.zaloOaId.slice('personal-zca-js-'.length) : undefined;
        const attachmentPath = serverAttachmentPath ?? undefined;
        const isGroup = recipientId.startsWith('group:');
        const targetId = isGroup ? recipientId.slice('group:'.length) : recipientId;
        if (attachmentPath) {
          if (isGroup && accountId) await this.personalZaloAccounts.sendGroupAttachment(targetId, messageToSend.content, attachmentPath, accountId);
          else if (isGroup) await this.personalZalo.sendGroupAttachment(targetId, messageToSend.content, attachmentPath);
          else if (accountId) await this.personalZaloAccounts.sendAttachment(targetId, messageToSend.content, attachmentPath, accountId);
          else await this.personalZalo.sendAttachment(targetId, messageToSend.content, attachmentPath);
        } else if (isGroup && accountId) {
          await this.personalZaloAccounts.sendGroupText(targetId, messageToSend.content, accountId);
        } else if (isGroup) {
          await this.personalZalo.sendGroupText(targetId, messageToSend.content);
        } else if (accountId) {
          await this.personalZaloAccounts.sendText(targetId, messageToSend.content, accountId);
        } else {
          await this.personalZalo.sendText(targetId, messageToSend.content);
        }
      }
    } catch (error) {
      failed = true;
      console.error('Gửi tin Zalo thất bại:', error);
    }
    const sentMessage = await this.prisma.message.update({
      where: { id: messageId },
      data: { status: failed ? 'FAILED' : 'SENT' },
      include: { sender: { select: { id: true, name: true, avatar: true } } },
    });

    this.gateway.emitNewMessage(conversationId, sentMessage);

    if (!failed) {
      const oa = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { zaloOAId: true },
      });
      if (oa) {
        await this.prisma.zaloOA.update({
          where: { id: oa.zaloOAId },
          data: { messagesSentToday: { increment: 1 } },
        });
      }
    }

    return { failed };
  }
}
