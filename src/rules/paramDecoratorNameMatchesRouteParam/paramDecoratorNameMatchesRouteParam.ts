import {httpMethodDecoratorNames} from "../../utils/decorators.js";
import {typedTokenHelpers} from "../../utils/typedTokenHelpers.js";
import {AST_NODE_TYPES, TSESTree} from "@typescript-eslint/utils";
import {createRule} from "../../utils/createRule.js";
import {JSONSchema4TypeName} from "@typescript-eslint/utils/json-schema";

interface ResultModel {
    hasColonInName: boolean;
    paramNameNotMatchedInPath: boolean;
    paramName?: string;
}

type RuleMessageIds =
    | "paramIdentifierDoesntNeedColon"
    | "paramIdentifierShouldMatchRouteOrController"
    | "paramIdentifierShouldMatchRouteOnly";

type RuleOptions = [
    {
        shouldCheckController: boolean;
    },
];

function pathLiterals(value: TSESTree.Node | null): string[] | null {
    if (
        value?.type === AST_NODE_TYPES.Literal &&
        typeof value.value === "string"
    )
        return [value.raw];
    if (value?.type !== AST_NODE_TYPES.ArrayExpression) return null;
    const paths: string[] = [];
    for (const item of value.elements) {
        const literals = pathLiterals(item);
        if (!literals) return null;
        paths.push(...literals);
    }
    return paths;
}

// null means some paths are dynamic, so we cannot prove a mismatch.
export const parsePathParts = (
    decorator?: TSESTree.Decorator
): string[] | null => {
    if (decorator?.expression.type !== AST_NODE_TYPES.CallExpression) return [];
    const argument = decorator.expression.arguments[0];
    if (!argument) return [];
    if (argument.type !== AST_NODE_TYPES.ObjectExpression)
        return pathLiterals(argument);
    for (const property of argument.properties) {
        if (property.type !== AST_NODE_TYPES.Property || property.computed)
            return null;
        const key = property.key;
        if (
            (key.type === AST_NODE_TYPES.Identifier && key.name === "path") ||
            (key.type === AST_NODE_TYPES.Literal && key.value === "path")
        )
            return pathLiterals(property.value);
    }
    return [];
};

export const isParameterNameIncludedInAPathPart = (
    paramName: string,
    pathPartsToCheck: string[]
): boolean =>
    pathPartsToCheck.some((path) =>
        path
            .slice(1, -1)
            .split("/")
            .includes(":" + paramName)
    );

const skip = {hasColonInName: false, paramNameNotMatchedInPath: false};

export const shouldTrigger = (
    decorator: TSESTree.Decorator,
    ruleOptions: RuleOptions
): ResultModel => {
    if (decorator.expression.type !== AST_NODE_TYPES.CallExpression)
        return skip;
    const argument = decorator.expression.arguments[0];
    if (
        argument?.type !== AST_NODE_TYPES.Literal ||
        typeof argument.value !== "string" ||
        !argument.value
    )
        return skip;
    const paramName = argument.value;
    if (paramName.startsWith(":")) return {...skip, hasColonInName: true};

    const method = decorator.parent.parent?.parent;
    if (method?.type !== AST_NODE_TYPES.MethodDefinition) return skip;
    const controller = method.parent.parent;
    const controllerPaths =
        ruleOptions[0].shouldCheckController &&
        controller.type === AST_NODE_TYPES.ClassDeclaration
            ? parsePathParts(
                  typedTokenHelpers.getDecoratorsNamed(controller, [
                      "Controller",
                  ])[0]
              )
            : [];
    const methodPaths = parsePathParts(
        typedTokenHelpers.getDecoratorsNamed(
            method,
            httpMethodDecoratorNames
        )[0]
    );
    if (!controllerPaths || !methodPaths) return skip;
    const paths = [...controllerPaths, ...methodPaths];
    if (paths.some((path) => /[*+?(){}]/.test(path))) return skip;
    return {
        hasColonInName: false,
        paramNameNotMatchedInPath: !isParameterNameIncludedInAPathPart(
            paramName,
            paths
        ),
        paramName,
    };
};

const defaultRuleOptions: RuleOptions = [{shouldCheckController: true}];

const rule = createRule<RuleOptions, RuleMessageIds>({
    name: "param-decorator-name-matches-route-param",
    meta: {
        defaultOptions: defaultRuleOptions,
        docs: {
            description:
                'Param decorators with a name parameter e.g. Param("myvar") should match a specified route parameter - e.g. Get(":myvar")',
        },
        messages: {
            paramIdentifierDoesntNeedColon:
                "You don't need to specify the colon (:) in a Param decorator",
            paramIdentifierShouldMatchRouteOrController:
                'The Param "{{paramName}}" could not be found in the related route or controller',
            paramIdentifierShouldMatchRouteOnly:
                'The Param "{{paramName}}" could not be found in the related route',
        },
        schema: [
            {
                type: "object" as JSONSchema4TypeName,
                additionalProperties: false,
                properties: {
                    shouldCheckController: {
                        description:
                            "If the name in the @Controller() decorator should be checked for route param matches or not. Turn this option off if you use variable for Controller paths that do not contain route params.",
                        type: "boolean",
                    },
                },
            },
        ],
        hasSuggestions: false,
        type: "suggestion",
    },

    create(context) {
        return {
            Decorator(node: TSESTree.Decorator): void {
                if (typedTokenHelpers.getDecoratorName(node) !== "Param")
                    return;
                const result = shouldTrigger(node, context.options);

                if (result.paramNameNotMatchedInPath) {
                    context.report({
                        node: node,
                        messageId: context.options[0].shouldCheckController
                            ? "paramIdentifierShouldMatchRouteOrController"
                            : "paramIdentifierShouldMatchRouteOnly",
                        data: {paramName: result.paramName},
                    });
                }

                if (result.hasColonInName) {
                    context.report({
                        node: node,
                        messageId: "paramIdentifierDoesntNeedColon",
                    });
                }
            },
        };
    },
});

export default rule;
