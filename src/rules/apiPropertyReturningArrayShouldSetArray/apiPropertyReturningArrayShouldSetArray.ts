import {createRule} from "../../utils/createRule.js";
import {requiredArrayFlag} from "../../utils/arrayDecorator.js";

const rule = createRule<
    [],
    "shouldSetArrayPropertyTrue" | "shouldSetArrayPropertyFalse"
>({
    name: "api-property-returning-array-should-set-array",
    meta: {
        docs: {
            description: "Properties of array should set array",
        },
        messages: {
            shouldSetArrayPropertyTrue: `Property returning array should set array option property true`,
            shouldSetArrayPropertyFalse: `Property not returning array should not set array option property true`,
        },
        schema: [],
        hasSuggestions: false,
        type: "suggestion",
    },

    create(context) {
        return {
            PropertyDefinition(node) {
                const shouldSetFlag = requiredArrayFlag(
                    node,
                    context.sourceCode.parserServices,
                    ["ApiProperty", "ApiPropertyOptional"],
                    "isArray"
                );
                if (shouldSetFlag !== undefined)
                    context.report({
                        node,
                        messageId: shouldSetFlag
                            ? "shouldSetArrayPropertyTrue"
                            : "shouldSetArrayPropertyFalse",
                    });
            },
        };
    },
});

export default rule;
