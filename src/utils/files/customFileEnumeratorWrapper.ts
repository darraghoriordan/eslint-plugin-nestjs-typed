import {glob} from "glob";
import path from "node:path";
import IsFilteredPath from "./isFilteredPath.js";

export class FileEnumerator {
    private readonly Patterns: string[];

    constructor(
        private readonly cwd: string,
        sourceGlobs: string[],
        private readonly filterFromPaths: string[]
    ) {
        this.Patterns = sourceGlobs.map((source) =>
            path.posix.normalize(
                path.extname(source) ? source : source + "/**/*.ts"
            )
        );
    }

    includes(filename: string): boolean {
        return (
            !IsFilteredPath.test(filename, this.filterFromPaths) &&
            !filename.split(path.sep).includes("node_modules") &&
            this.Patterns.some((pattern) =>
                path.matchesGlob(
                    path.isAbsolute(pattern)
                        ? filename
                        : path.relative(this.cwd, filename),
                    pattern
                )
            )
        );
    }

    enumerateFiles(): string[] {
        return glob
            .sync(this.Patterns, {
                cwd: this.cwd,
                ignore: ["**/node_modules/**"],
                nodir: true,
                absolute: true,
            })
            .filter(
                (filename) =>
                    !IsFilteredPath.test(filename, this.filterFromPaths)
            );
    }
}
