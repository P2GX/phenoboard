import { HpoTermDuplet } from "ng-hpo-uikit";

export interface DemographDto {
  individualId: string;
  comment: string;
  ageOfOnset: string;
  ageAtLastEncounter: string;
  deceased: string;
  timeOfDeath: string;
  causeOfDeath: HpoTermDuplet | null;
  sex: string;
}

export function defaultDemographDto(): DemographDto {
  return {
    individualId: '',
    comment: '',
    ageOfOnset: 'na',
    ageAtLastEncounter: 'na',
    deceased: 'na',
    timeOfDeath: 'na',
    causeOfDeath: null,
    sex: 'U',
  };
}
