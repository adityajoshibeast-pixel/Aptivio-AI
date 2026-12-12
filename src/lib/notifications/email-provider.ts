export interface EmailNotificationMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailNotificationProvider {
  send(message: EmailNotificationMessage): Promise<void>;
}
