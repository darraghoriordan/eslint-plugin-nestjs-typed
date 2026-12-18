### Rule: param-decorator-name-matches-route-param

This rule will verify you have entered a `Param("name")` that has a matching url parameter in a `@Controller()` or method decorator (like `@Get()` or `@Post()`)

The rule checks string literals and arrays of strings, including `@Controller({path: ["users/:id", "people/:id"]})`. Underscores are ordinary path characters. Dynamic paths and patterns containing `+?()*{}` are skipped.

this PASSES because the uuid param is in the `Get()` decorator

```ts
@Controller("custom-bot")
export class CustomBotController {
    constructor() {}

    @Get(":uuid")
    @ApiOkResponse({type: CustomBot})
    findOne(
        @Param("uuid") uuid: string,
        @Request() request: RequestWithUser
    ): Promise<CustomBot> {
        return this.customBotService.findOne(uuid, request.user.uuid);
    }
}
```

this PASSES because the uuid param is in the `Controller()` decorator

```ts
@Controller("custom-bot/:uuid")
export class CustomBotController {
    constructor() {}

    @Get()
    @ApiOkResponse({type: CustomBot})
    findOne(
        @Param("uuid") uuid: string,
        @Request() request: RequestWithUser
    ): Promise<CustomBot> {
        return this.customBotService.findOne(uuid, request.user.uuid);
    }
}
```

This FAILS because there is a typo in the param decorator

```ts
@Controller("custom-bot")
export class CustomBotController {
    constructor() {}

    @Get(":uuid")
    @ApiOkResponse({type: CustomBot})
    findOne(
        @Param("uui") uuid: string,
        @Request() request: RequestWithUser
    ): Promise<CustomBot> {
        return this.customBotService.findOne(uuid, request.user.uuid);
    }
}
```

this FAILS because you shouldn't put the `:` in the param decorator. This is just the way NestJS params work. You use ":" in the route to indicate the word is meant to be a param. But when using the @Param() decorator, you should just use the name, i.e. do not use ":". In the example below `@Param("uuid")` is correct.

```ts
@Controller("custom-bot")
export class CustomBotController {
    constructor() {}

    @Get(":uuid")
    @ApiOkResponse({type: CustomBot})
    findOne(
        @Param(":uuid") uuid: string,
        @Request() request: RequestWithUser
    ): Promise<CustomBot> {
        return this.customBotService.findOne(uuid, request.user.uuid);
    }
}
```

-----

### Configuration

This rule has one option that can be configured: `shouldCheckController` which defaults to `true`.

If you want to skip checking the `@Controller()` name for route param matches, you can use this configuration

```ts
    "@darraghor/param-decorator-name-matches-route-param": [
            "error",
            { shouldCheckController: false },
        ],
```

With the `shouldCheckController: false` option set, the following rule will FAIL since the param `uui` does not match what is in the `@Get`. Normally this would be ignored since the `@Controller` contains a variable, which this rule cannot check the contents of.

```ts
import { SOME_PATH } from '../shared-paths';

@Controller(SOME_PATH)
export class CustomBotController {
    constructor() {}

    @Get(":uuid")
    @ApiOkResponse({type: CustomBot})
    findOne(
        @Param("uui") uuid: string,
        @Request() request: RequestWithUser
    ): Promise<CustomBot> {
        return this.customBotService.findOne(uuid, request.user.uuid);
    }
}
```