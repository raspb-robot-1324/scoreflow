import type { MessageKey, Translator } from "./i18n/translate";
import { defaultRubric } from "./scoring";
import type { RubricCriterion } from "./types";

const DEFAULTS = new Map(defaultRubric().map((c) => [c.id, c]));

/** Built-in criteria are translated. Anything organizers reworded shows as written. */
export function rubricText(criterion: RubricCriterion, t: Translator) {
  const original = DEFAULTS.get(criterion.id);
  return {
    name:
      original?.name === criterion.name
        ? t(`rubric.${criterion.id}.name` as MessageKey)
        : criterion.name,
    description:
      original?.description === criterion.description
        ? t(`rubric.${criterion.id}.text` as MessageKey)
        : criterion.description,
  };
}
