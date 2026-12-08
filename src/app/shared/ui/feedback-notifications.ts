import { Injectable, signal } from '@angular/core';

export interface FeedbackNotification {
  readonly owner: object;
  readonly title: string;
  readonly messages: readonly string[];
  readonly error: boolean;
  readonly onDismiss: () => void;
}

@Injectable({ providedIn: 'root' })
export class FeedbackNotifications {
  readonly notifications = signal<readonly FeedbackNotification[]>([]);

  show(notification: FeedbackNotification): void {
    this.notifications.update((items) => {
      const previous = items.find((item) => item.owner === notification.owner);
      if (
        previous &&
        previous.title === notification.title &&
        previous.error === notification.error &&
        previous.messages.length === notification.messages.length &&
        previous.messages.every((message, index) => message === notification.messages[index])
      )
        return items;
      const remaining = items.filter(
        (item) =>
          item.owner !== notification.owner &&
          !(
            item.error === notification.error &&
            item.title === notification.title &&
            item.messages.length === notification.messages.length &&
            item.messages.every((message, index) => message === notification.messages[index])
          ),
      );
      return [...remaining, notification].slice(-4);
    });
  }

  dismiss(owner: object, notify = false): void {
    const item = this.notifications().find((notification) => notification.owner === owner);
    this.notifications.update((items) => items.filter((item) => item.owner !== owner));
    if (notify) item?.onDismiss();
  }

  clear(): void {
    this.notifications.set([]);
  }
}
