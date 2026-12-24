import { defineModel } from "../../model/define.mjs";
import { UiTranslation } from "./entities.mjs";

export const UiTranslationModel = defineModel({
  name: "ui_translation",
  label: "UI translation",
  description: "One UI message term for one locale; export bundles feed reviewed changes into the code dictionary.",
  entity: UiTranslation,
  uniqueGroups: [["key", "locale"]],
  fields: {
    id: { type: "string", readonly: true },
    key: { type: "string", required: true, maxLength: 200 },
    locale: { type: "selection", required: true, options: ["id", "en"] },
    value: { type: "text", required: true, maxLength: 4000 },
    updatedBy: { type: "string", readonly: true },
    updatedAt: { type: "datetime", readonly: true },
  },
  access: {
    editor: ["create", "read", "write"],
    reviewer: ["read"],
    admin: ["create", "read", "write", "unlink"],
  },
});
