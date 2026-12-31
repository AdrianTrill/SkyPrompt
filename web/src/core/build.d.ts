// What the page uses from the compiled C++ core. See core/src/api.cpp.
declare module '*/build/skyprompt.js' {
  export interface CoreModule {
    HEAPF32: Float32Array<ArrayBuffer>;
    HEAPU8: Uint8Array<ArrayBuffer>;
    _malloc(bytes: number): number;
    _free(pointer: number): void;

    _sky_form_parts(numbers: number, count: number, drones: number): number;
    _sky_form_picture(rgba: number, width: number, height: number, drones: number): number;
    _sky_spots(): number;
    _sky_colors(): number;
    _sky_lights(): number;
    _sky_motion_of(): number;
    _sky_motions(): number;
    _sky_motion_count(): number;
    _sky_pace(): number;
    _sky_pace_change(): number;
    _sky_closest_in_shape(): number;

    _sky_plan(from: number, drones: number): number;
    _sky_plan_nothing(from: number, drones: number): number;
    _sky_crash_of(): number;
    _sky_crash_times(): number;
    _sky_total(): number;
    _sky_proven_minimum(): number;
    _sky_closest_in_flight(): number;
    _sky_unplanned_close_pairs(): number;

    _sky_show_begin(drones: number): void;
    _sky_show_fly(spots: number, motionOf: number, motions: number, motionCount: number, pace: number, paceChange: number): void;
    _sky_show_advance(seconds: number): void;
    _sky_show_stop(): number;
    _sky_show_carry_on(): void;
    _sky_show_drop_next(): void;
    _sky_show_positions(): number;
    _sky_show_flying(): number;
    _sky_show_flights(): number;
    _sky_show_flown(): number;
    _sky_show_closest(): number;
  }
  export default function createCore(): Promise<CoreModule>;
}
