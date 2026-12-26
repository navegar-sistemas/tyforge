import { parentPort } from "node:worker_threads";
import { ClassDomainModels } from "@tyforge/domain-models/class-domain-models.base";
import { SchemaBuilder } from "./schema-build";
import { decodeSchema } from "./batch-schema-codec";
import type { TEncodedSchema } from "./batch-schema-codec";
import { TypeGuard } from "../tools/type_guard";
import { isFailure } from "@tyforge/result/result";
import { TypeField } from "@tyforge/type-fields/_base/type-field.base";

interface IWorkerMessage {
  schema: TEncodedSchema;
  settings: Parameters<typeof TypeField.configure>[0];
  items: unknown[];
  startIndex: number;
}

interface IWorkerSuccess {
  index: number;
  value: unknown;
}

interface IWorkerFailure {
  index: number;
  error: Record<string, unknown>;
}

interface IWorkerResult {
  successes: IWorkerSuccess[];
  failures: IWorkerFailure[];
}

function postError(
  port: NonNullable<typeof parentPort>,
  detail: string,
  startIndex = 0,
): void {
  port.postMessage({
    successes: [],
    failures: [{ index: startIndex, error: { detail } }],
  });
}

if (parentPort) {
  const port = parentPort;

  port.on("message", (msg: IWorkerMessage) => {
    const rootCheck = TypeGuard.isObject(msg, "message");
    if (isFailure(rootCheck)) {
      postError(port, "Invalid worker message: expected object");
      return;
    }

    const schemaCheck = TypeGuard.isArray(msg.schema, "schema");
    if (isFailure(schemaCheck)) {
      postError(
        port,
        "Invalid worker message: schema must be an array",
        msg.startIndex,
      );
      return;
    }

    const itemsCheck = TypeGuard.isArray(msg.items, "items");
    if (isFailure(itemsCheck)) {
      postError(
        port,
        "Invalid worker message: items must be an array",
        msg.startIndex,
      );
      return;
    }

    const indexCheck = TypeGuard.isNumber(msg.startIndex, "startIndex");
    if (isFailure(indexCheck)) {
      postError(port, "Invalid worker message: startIndex must be a number");
      return;
    }

    if (msg.items.length > 100000) {
      port.postMessage({
        successes: [],
        failures: [
          {
            index: 0,
            error: { detail: "Chunk exceeds maximum size of 100000 items" },
          },
        ],
      });
      return;
    }

    TypeField.configure(msg.settings);
    const compiled = SchemaBuilder.compile(decodeSchema(msg.schema));

    const successes: IWorkerSuccess[] = [];
    const failures: IWorkerFailure[] = [];

    for (let i = 0; i < msg.items.length; i++) {
      const item = msg.items[i];
      if (!TypeGuard.isRecord(item)) {
        failures.push({
          index: msg.startIndex + i,
          error: { detail: "Expected object" },
        });
        continue;
      }
      const result = compiled.create<unknown>(item);
      if (result.success) {
        // The converted value, not the raw item: FCurrency turns 1.5 into 150.
        successes.push({
          index: msg.startIndex + i,
          value: ClassDomainModels.toPrimitives(result.value, "redacted"),
        });
      } else {
        const errJson = result.error.toJSON();
        if (TypeGuard.isRecord(errJson)) {
          failures.push({ index: msg.startIndex + i, error: errJson });
        } else {
          failures.push({
            index: msg.startIndex + i,
            error: { detail: String(errJson) },
          });
        }
      }
    }

    port.postMessage({ successes, failures } satisfies IWorkerResult);
  });
}
