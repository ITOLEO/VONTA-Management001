import { sheetFields, type SheetInfo } from '../domain/sheetIntake';

export function SheetFields({
  info,
  change,
}: {
  info: SheetInfo;
  change: (value: SheetInfo) => void;
}) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2 text-sm">
      <legend className="mb-3 text-base font-semibold">Blueprint specifications</legend>
      {(Object.keys(sheetFields) as (keyof SheetInfo)[]).map((key) => (
        <label key={key}>
          {sheetFields[key]}
          <input
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2"
            type={
              key === 'date'
                ? 'date'
                : ['scale', 'datum', 'north'].includes(key)
                  ? 'number'
                  : 'text'
            }
            step="any"
            min={key === 'scale' ? 1 : key === 'north' ? 0 : undefined}
            max={key === 'north' ? 359.999 : undefined}
            maxLength={500}
            value={info[key]}
            placeholder="Unspecified"
            onChange={(event) => change({ ...info, [key]: event.target.value })}
          />
        </label>
      ))}
    </fieldset>
  );
}
