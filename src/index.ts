import dotenv from "dotenv";
import type { PipedrivePerson } from "./types/pipedrive";
import inputData from "./mappings/inputData.json";
import mappings from "./mappings/mappings.json";

dotenv.config();

const apiKey = process.env.PIPEDRIVE_API_KEY;
const companyDomain = process.env.PIPEDRIVE_COMPANY_DOMAIN;
const baseUrl = `https://${companyDomain}.pipedrive.com/api/v1`;

interface FieldMapping {
  pipedriveKey: string;
  inputKey: string;
}

function getValueByPath(data: any, path: string): any {
  return path
    .split(".")
    .reduce((value, key) => (value ? value[key] : undefined), data);
}

function buildPersonPayload(mappingList: FieldMapping[]): Record<string, any> {
  const payload: Record<string, any> = {};

  for (const mapping of mappingList) {
    const value = getValueByPath(inputData, mapping.inputKey);

    if (value === undefined || value === null || value === "") {
      console.warn(
        `Skipping "${mapping.pipedriveKey}" - no value found at inputData.${mapping.inputKey}`
      );
      continue;
    }

    if (mapping.pipedriveKey === "email" || mapping.pipedriveKey === "phone") {
      payload[mapping.pipedriveKey] = [{ value, primary: true }];
    } else {
      payload[mapping.pipedriveKey] = value;
    }
  }

  return payload;
}

async function findPersonByName(name: string): Promise<number | null> {
  const url = `${baseUrl}/persons/search?term=${encodeURIComponent(
    name
  )}&fields=name&exact_match=true&api_token=${apiKey}`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Pipedrive search failed: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  const items = result?.data?.items ?? [];

  if (items.length === 0) {
    return null;
  }

  if (items.length > 1) {
    console.warn(`Found ${items.length} people named "${name}" - using the first match.`);
  }

  return items[0].item.id;
}

async function createPerson(payload: Record<string, any>): Promise<PipedrivePerson> {
  const response = await fetch(`${baseUrl}/persons?api_token=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to create person: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  return result.data;
}

async function updatePerson(id: number, payload: Record<string, any>): Promise<PipedrivePerson> {
  const response = await fetch(`${baseUrl}/persons/${id}?api_token=${apiKey}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to update person: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  return result.data;
}

const syncPdPerson = async (): Promise<PipedrivePerson> => {
  try {
    if (!apiKey || !companyDomain) {
      throw new Error("Missing PIPEDRIVE_API_KEY or PIPEDRIVE_COMPANY_DOMAIN in .env file");
    }

    const payload = buildPersonPayload(mappings as FieldMapping[]);

    if (!payload.name) {
      throw new Error('Mapping for "name" is missing or empty - cannot sync person without a name');
    }

    const existingPersonId = await findPersonByName(payload.name);

    if (existingPersonId) {
      console.log(`Person "${payload.name}" already exists (id: ${existingPersonId}), updating...`);
      return await updatePerson(existingPersonId, payload);
    }

    console.log(`Person "${payload.name}" not found, creating a new person...`);
    return await createPerson(payload);
  } catch (error) {
    console.error("syncPdPerson failed:", error instanceof Error ? error.message : error);
    throw error;
  }
};

const run = async () => {
  const pipedrivePerson = await syncPdPerson();
  console.log(pipedrivePerson);
};

run();