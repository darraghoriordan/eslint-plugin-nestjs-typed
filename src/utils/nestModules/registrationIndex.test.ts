import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ts from "typescript";
import {parse} from "@typescript-eslint/typescript-estree";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {FileEnumerator} from "../files/customFileEnumeratorWrapper.js";
import {RegistrationIndex} from "./registrationIndex.js";

describe("provider discovery", () => {
    let root: string;
    let moduleFile: string;
    let target: string;
    let index: RegistrationIndex;
    const moduleCode = "@Module({providers: [A]}) export class AppModule {}";
    const hasProvider = () => index.has("providers", "A", target);

    beforeEach(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), "nest-index-"));
        moduleFile = path.join(root, "module.ts");
        target = path.join(root, "target.ts");
        index = new RegistrationIndex(
            new FileEnumerator(root, ["./*.ts"], ["\\.spec\\."])
        );
    });
    afterEach(() => {
        vi.restoreAllMocks();
        fs.rmSync(root, {recursive: true, force: true});
    });
    it("does not scan on ordinary buffers and retains unsaved module edits before lookup", () => {
        const scan = vi.spyOn(FileEnumerator.prototype, "enumerateFiles");
        fs.writeFileSync(moduleFile, "export const x = 1");
        index.update(target, parse("export const unrelated = true"));
        index.update(moduleFile, parse(moduleCode));
        expect(scan).not.toHaveBeenCalled();
        expect(hasProvider()).toBe(true);
        expect(scan).toHaveBeenCalledTimes(1);
        index.update(moduleFile, parse("export class Other {}"));
        expect(hasProvider()).toBe(false);
    });
    it("drops deleted files and ignores excluded and out-of-glob edits", () => {
        fs.writeFileSync(moduleFile, moduleCode);
        expect(hasProvider()).toBe(true);
        fs.unlinkSync(moduleFile);
        index.update(path.join(root, "example.spec.ts"), parse(moduleCode));
        index.update(path.join(root, "other", "module.ts"), parse(moduleCode));
        expect(hasProvider()).toBe(false);
    });
    it("recovers after a syntax error without reporting a false missing registration", () => {
        fs.writeFileSync(moduleFile, "@Module({ providers: [");
        expect(hasProvider()).toBe(true);
        fs.writeFileSync(moduleFile, "export const unrelated = 1");
        expect(hasProvider()).toBe(false);
    });
    it("discovers files added on disk on the next periodic scan", () => {
        const clock = vi.spyOn(Date, "now");
        clock.mockReturnValue(1000);
        expect(hasProvider()).toBe(false);
        fs.writeFileSync(moduleFile, moduleCode);
        clock.mockReturnValue(7000);
        expect(hasProvider()).toBe(true);
    });
    it("distinguishes same-named services when TypeScript can resolve the import", () => {
        const other = path.join(root, "other.ts");
        for (const file of [target, other])
            fs.writeFileSync(file, "export class A {}");
        fs.writeFileSync(
            moduleFile,
            'import {A} from "./target";' + moduleCode
        );
        const program = ts.createProgram([moduleFile, target, other], {
            noLib: true,
            types: [],
            module: ts.ModuleKind.NodeNext,
            moduleResolution: ts.ModuleResolutionKind.NodeNext,
        });
        expect(index.has("providers", "A", target, program)).toBe(true);
        expect(index.has("providers", "A", other, program)).toBe(false);
    });
});
