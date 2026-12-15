import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory =
  path.basename(currentDir) === 'dist'
    ? path.resolve(currentDir, '../server/data')
    : path.resolve(currentDir, '../data');
const dataFile = path.join(dataDirectory, 'incidents.json');

const readIncidents = async () => {
  try {
    const contents = await fs.readFile(dataFile, 'utf8');
    const incidents = JSON.parse(contents);
    return Array.isArray(incidents) ? incidents : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
};

const writeIncidents = async (incidents) => {
  await fs.mkdir(dataDirectory, { recursive: true });
  const temporaryFile = `${dataFile}.tmp`;
  await fs.writeFile(temporaryFile, JSON.stringify(incidents, null, 2), 'utf8');
  await fs.rename(temporaryFile, dataFile);
};

export const listStoredIncidents = readIncidents;

export const createStoredIncident = async (incident) => {
  const incidents = await readIncidents();
  incidents.unshift(incident);
  await writeIncidents(incidents);
  return incident;
};

export const updateStoredIncident = async (id, update) => {
  const incidents = await readIncidents();
  const index = incidents.findIndex((incident) => incident.id === id);
  if (index === -1) return null;
  incidents[index] = { ...incidents[index], ...update, updatedAt: new Date().toISOString() };
  await writeIncidents(incidents);
  return incidents[index];
};

export const deleteStoredIncident = async (id) => {
  const incidents = await readIncidents();
  const index = incidents.findIndex((incident) => incident.id === id);
  if (index === -1) return null;
  const [deleted] = incidents.splice(index, 1);
  await writeIncidents(incidents);
  return deleted;
};
