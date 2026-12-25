import { defineEntity, p } from "@mikro-orm/sqlite";

export class UiTranslation {}

export const UiTranslationSchema = defineEntity({
  name: "UiTranslation",
  class: UiTranslation,
  tableName: "ui_translation",
  properties: {
    id: p.string().primary(),
    key: p.string(),
    locale: p.string(),
    value: p.text(),
    updatedBy: p.string(),
    updatedAt: p.datetime(),
    createUid: p.string().nullable(),
    createDate: p.datetime().nullable(),
    writeUid: p.string().nullable(),
    writeDate: p.datetime().nullable(),
  },
});
