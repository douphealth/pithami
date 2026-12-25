/* Written by test/start-demo.mjs. The home on the first picture and one small picture for each kind of room, as share codes: every room was furnished and checked by starter.js.
   at: corner in the home, tag: place of the name, path: the way from the door to the narrowest spot (spot, between the points ab, cm wide). */
export const HOME = [
  { type: 'hall', at: [0,434], tag: [245,65], key: 'space', cm: 100, spot: [90,80], ab: [[90,130],[100,30]], door: [914,65], path: [[914,65],[144,66],[100,80]], code: '2BwcAjBUFb2xpdmUDb2FrBAAAtEcAtEeUCgCUCgYQAcgBhAe0EAAHANAezAi0EAAHAOwsoAa0EAAHAsAqoAa0EAAHAsQivAW0EAAHAqwRoAa0EAAEIIAB6AesAugHrAIfggG8UMwSoAbcARKAAfSKATz0AzwdgwH8AqwRwALAAgCWXw' },
  { type: 'living', at: [0,0], tag: [385,105], key: 'seats', cm: 136, spot: [325,352], ab: [[325,420],[257,337]], door: [447,420], path: [[447,420],[444,386],[424,366],[325,352]], code: '2AAcAjBUHc2h1dHRlcgNvYWsEAACYKgCYKuggAOggAwcC_ALMCLQQAAUApA3QD7AJhAcFA9wLsAmwCYQHCQGDAdYN6CCMFdYNBYEBoFHoIMAMkAMCgAHgIcgGtAa0BgSDAdoZnijoB6YEAoIB4CGIO7QGtAYDgwHUJaAu4APgAxyDAaQDpAj8AvwCHYMB6gPyOcIDwgMegwHaGZ4o4BKkDQCC4A' },
  { type: 'kitchen', at: [554,0], tag: [180,122], key: 'eat', cm: 103, spot: [126,321], ab: [[126,372],[126,269]], door: [60,420], path: [[60,420],[64,326],[284,296],[264,136],[60,126]], code: '2AgcAjBUFbmlnaHQEdGlsZQQAAJAcAJAc6CAA6CACEAKoFKAGtBAABQDMCPgKsAmEBwgZgAHYBJQF2ASUBRiAAYgO7ATYBOwEFoABgBnsBKAG7AQYgAGIJ-wE6AfsBBeAAcgz7ATYBOwECYADgBnmI_gKoAYEFIEB9DX4PNgErAIdggHOE9I9wgPCAwAroA' },
  { type: 'bedroom', at: [0,578], tag: [205,312], key: 'space', cm: 94, spot: [330,47], ab: [[330,0],[330,94]], door: [330,0], path: [[330,0],[330,47]], code: '2AQcAjBUIbGF2ZW5kZXIDb2FrBAAA2B0A2B3IGgDIGgIQANQWoAa0EAAFApQK-AqwCYQHBQyBAfwq_BukDbQQEIMB2AS0KdwL2AQPgQGgOPYswgOQAx2AAf4D_gPCA8IDHoEBvB78G9AP-AoAx9E' },
  { type: 'bath', at: [394,578], tag: [95,212], key: 'shower', cm: 76, spot: [104,302], ab: [[104,340],[142,260]], door: [43,0], path: [[43,0],[104,302]], code: '2CAcAjBUHc2h1dHRlcgR0aWxlBAAA7A4A7A7IGgDIGgIAAFC8BbQQAAUCigXYBNgE3AsFJIEBuBewCbAJoAYigQH4GfAuoAbgAyGDAZQFlDL8ApQFJYMJZMga9ANksAkdgwH-A9YrwgPCAwABAzEA4Uk' },
  { type: 'kids', at: [598,578], tag: [110,190], key: 'desk', cm: 106, spot: [53,53], ab: [[53,0],[106,100]], door: [54,0], path: [[54,0],[74,146],[146,197]], code: '2BQcAjBUEcG9tZQNvYWsEAADYGADYGMgaAMgaAgAAjAGgBrQQAAUBsAmUCrAJhAcGDYEB_CDoB-gHtBATgQHYLLAisAnYBBCCAegHzDDoB8QEBoIB8BXkMqAGrAImgwGQJrAipAOkAx6AAZgR2B3ADMwIAHQ4' }
];
export const PICTURES = {
  living: ['eat','2AAcAjBUHc2h1dHRlcgNvYWsEAAD4IwD4I9gdANgdAhACUKAGtBAABQDADPgKsAmEBwcAggGCEJg0ghCYBwWAAcAMkAPADJADCYEDuDD4CvgK0gYEBIIBghCSIugHpgQHgQHMRNgd-AqkAx2AAa5E_gPCA8IDHoIB4BKSIuASpA0AJ5k'],
  bedroom: ['space','2AQcAjBUIbGF2ZW5kZXIDb2FrBAAAoB8AoB-sGwCsGwIQAlCgBrQQAAUAlAr4CrAJhAcGDIMBtBDEHaQNtBAQgQHoOdwL3AvYBA-DAZADygzCA5ADD4MBkAO-LsIDkAMdgwH-A8YFwgPCAx6DAfQcxB3QD_gKAPLV'],
  kids: ['play','2BQcAjBUEcG9tZQNvYWsEAACQHACQHLgXALgXAhACUKAGtBAABQDMCPgKsAmEBwYNgAmMBpANjAaQDagFEIEB3DPoB-gHxAQGggGgBsQsoAasAiWCCZAczCugBqQD4AMDgAGQHMIDwgPCAx6BAawbuBfADMwIAAIAEQADIgCoew'],
  office: ['light','2BAcAjBUFbmlnaHQGd2FsbnV0BAAAyBoAyBrwFQDwFQIQAlCgBrQQAAUA6Af4CrAJhAcFE4AByBqgBsAMoAYGggGwCaApsAnAAhSBAYAy8BXYBJADAoAB_AeMBowGjAYdgAHOMf4DwgPCAwAlDg'],
  dining: ['many','2AwcAjBUFb2xpdmUHaGVycmluZwQAAKAfAKAfyBoAyBoCEAJQoAa0EAAFAJQK-AqwCYQHBAmAA6AfjhGYEbYHCAeCAcAMzjHADMIDHYABwgP-A8IDwgMcgAHEO7gD_AL8AgDXAg'],
  kitchen: ['eat','2AgcAjBUHc2h1dHRlcgR0aWxlBAAAkBwAkBzwFQDwFQIQAlCgBrQQAAUAzAj4CrAJhAcHF4MB7ASIJ9gE7AQYgwHsBMga6AfsBBaDAewEiA7YBOwEGYMBlAXYBNgElAUJgQP8JfgK-AqgBgQUggGQHLQp2ASsAh2CAaok4ifCA8IDAGxm'],
  bath: ['tub','2CAcAjBUFY2hhbGsEdGlsZQQAAKgUAKgUtBAAtBACEAJQvAW0EAAFAOgH2ATYBNwLBCODAe4FpA2kDe4FIoEB8CSgBqAG4AMhgQG8I7wP_AKUBR2DAfwCiB3AAsACAAJo'],
  studio: ['apart','2BgcAjBUFbmlnaHQDb2FrBAAAuDAAuDD4IwD4IwIQAlCgBrQQAAUAtBDQD7AJhAcNGYMBlAWYQ9gElAUYgwHsBOg52ATsBBaDAewE8C6gBuwEGIMB7ASEIMwI7AQXgwHsBOAS2ATsBBiDAewElAr0A-wEDIIBuDC8N9wLtBAAgQGAWvgjug7wBgmBA6Q1oAagBu4FAhCAAZRV2ATcC9gED4IBhiHgRMIDkAMdgQGGXbA2wgPCAx6BAeBJ-CPgEqQNAOpY'],
  hall: ['sit','2BwcAjBUFb2xpdmUGbW9zYWljBAAAkBwAkBykDQCkDQIQA5ADhAe0EAAHAcIDoAa0EAAFC4AB6AfoAugH6AIggAGcMZgChAeYAh-CAYAy7BigBtwBEoABkBw89AM8CIIBvAXOGLwF-gEAv3M']
};
