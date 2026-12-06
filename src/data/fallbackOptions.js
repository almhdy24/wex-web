// Built-in option lists for the core laptop and phone choice fields (copied from wex-api SpecSeedData).
// Used ONLY when the API sends such a field without options, so the form shows chips instead of a bare text box.
// Regenerated/checked against docs/contracts/spec-schema.json by admin-schema-shape.test.js.
export const FALLBACK_OPTIONS = {
 "laptop": {
  "cpu_brand": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "intel",
     "label": "Intel"
    },
    {
     "value": "amd",
     "label": "AMD"
    },
    {
     "value": "apple",
     "label": "Apple"
    },
    {
     "value": "qualcomm",
     "label": "Qualcomm"
    }
   ]
  },
  "cpu_family": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "i3",
     "label": "Core i3"
    },
    {
     "value": "i5",
     "label": "Core i5"
    },
    {
     "value": "i7",
     "label": "Core i7"
    },
    {
     "value": "i9",
     "label": "Core i9"
    },
    {
     "value": "ryzen3",
     "label": "Ryzen 3"
    },
    {
     "value": "ryzen5",
     "label": "Ryzen 5"
    },
    {
     "value": "ryzen7",
     "label": "Ryzen 7"
    },
    {
     "value": "ryzen9",
     "label": "Ryzen 9"
    },
    {
     "value": "m1",
     "label": "Apple M1"
    },
    {
     "value": "m2",
     "label": "Apple M2"
    },
    {
     "value": "m3",
     "label": "Apple M3"
    },
    {
     "value": "celeron",
     "label": "Celeron"
    },
    {
     "value": "pentium",
     "label": "Pentium"
    }
   ]
  },
  "cpu_gen": {
   "type": "select",
   "allow_other": false,
   "options": [
    {
     "value": "4",
     "label": "الجيل 4"
    },
    {
     "value": "5",
     "label": "الجيل 5"
    },
    {
     "value": "6",
     "label": "الجيل 6"
    },
    {
     "value": "7",
     "label": "الجيل 7"
    },
    {
     "value": "8",
     "label": "الجيل 8"
    },
    {
     "value": "9",
     "label": "الجيل 9"
    },
    {
     "value": "10",
     "label": "الجيل 10"
    },
    {
     "value": "11",
     "label": "الجيل 11"
    },
    {
     "value": "12",
     "label": "الجيل 12"
    },
    {
     "value": "13",
     "label": "الجيل 13"
    },
    {
     "value": "14",
     "label": "الجيل 14"
    }
   ]
  },
  "ram_gb": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "4",
     "label": "4 GB"
    },
    {
     "value": "8",
     "label": "8 GB"
    },
    {
     "value": "16",
     "label": "16 GB"
    },
    {
     "value": "32",
     "label": "32 GB"
    },
    {
     "value": "64",
     "label": "64 GB"
    }
   ]
  },
  "ram_type": {
   "type": "select",
   "allow_other": false,
   "options": [
    {
     "value": "DDR3",
     "label": "DDR3"
    },
    {
     "value": "DDR4",
     "label": "DDR4"
    },
    {
     "value": "DDR5",
     "label": "DDR5"
    },
    {
     "value": "LPDDR4",
     "label": "LPDDR4"
    },
    {
     "value": "LPDDR5",
     "label": "LPDDR5"
    }
   ]
  },
  "storage_gb": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "128",
     "label": "128 GB"
    },
    {
     "value": "256",
     "label": "256 GB"
    },
    {
     "value": "512",
     "label": "512 GB"
    },
    {
     "value": "1024",
     "label": "1 TB"
    },
    {
     "value": "2048",
     "label": "2 TB"
    }
   ]
  },
  "storage_type": {
   "type": "multiselect",
   "allow_other": false,
   "options": [
    {
     "value": "SSD",
     "label": "SSD (SATA)"
    },
    {
     "value": "NVMe",
     "label": "SSD (NVMe)"
    },
    {
     "value": "HDD",
     "label": "HDD"
    },
    {
     "value": "eMMC",
     "label": "eMMC"
    }
   ]
  },
  "screen_inch": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "11.6",
     "label": "11.6 بوصة"
    },
    {
     "value": "13.3",
     "label": "13.3 بوصة"
    },
    {
     "value": "14",
     "label": "14 بوصة"
    },
    {
     "value": "15.6",
     "label": "15.6 بوصة"
    },
    {
     "value": "17.3",
     "label": "17.3 بوصة"
    }
   ]
  },
  "resolution": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "HD",
     "label": "HD"
    },
    {
     "value": "FHD",
     "label": "Full HD"
    },
    {
     "value": "QHD",
     "label": "QHD"
    },
    {
     "value": "4K",
     "label": "4K"
    }
   ]
  },
  "panel": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "IPS",
     "label": "IPS"
    },
    {
     "value": "TN",
     "label": "TN"
    },
    {
     "value": "OLED",
     "label": "OLED"
    }
   ]
  },
  "gpu_kind": {
   "type": "select",
   "allow_other": false,
   "options": [
    {
     "value": "integrated",
     "label": "مدمج"
    },
    {
     "value": "dedicated",
     "label": "مخصص"
    }
   ]
  },
  "os": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "win11",
     "label": "Windows 11"
    },
    {
     "value": "win11_home",
     "label": "Windows 11 Home"
    },
    {
     "value": "win11_pro",
     "label": "Windows 11 Pro"
    },
    {
     "value": "win10",
     "label": "Windows 10"
    },
    {
     "value": "win10_home",
     "label": "Windows 10 Home"
    },
    {
     "value": "win10_pro",
     "label": "Windows 10 Pro"
    },
    {
     "value": "macos",
     "label": "macOS"
    },
    {
     "value": "linux",
     "label": "Linux"
    },
    {
     "value": "none",
     "label": "بدون نظام"
    }
   ]
  },
  "color": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "black",
     "label": "أسود"
    },
    {
     "value": "white",
     "label": "أبيض"
    },
    {
     "value": "silver",
     "label": "فضي"
    },
    {
     "value": "gray",
     "label": "رمادي"
    },
    {
     "value": "blue",
     "label": "أزرق"
    },
    {
     "value": "red",
     "label": "أحمر"
    },
    {
     "value": "green",
     "label": "أخضر"
    },
    {
     "value": "gold",
     "label": "ذهبي"
    },
    {
     "value": "pink",
     "label": "وردي"
    },
    {
     "value": "purple",
     "label": "بنفسجي"
    }
   ]
  }
 },
 "phone": {
  "storage_gb": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "32",
     "label": "32 GB"
    },
    {
     "value": "64",
     "label": "64 GB"
    },
    {
     "value": "128",
     "label": "128 GB"
    },
    {
     "value": "256",
     "label": "256 GB"
    },
    {
     "value": "512",
     "label": "512 GB"
    },
    {
     "value": "1024",
     "label": "1 TB"
    }
   ]
  },
  "ram_gb": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "2",
     "label": "2 GB"
    },
    {
     "value": "3",
     "label": "3 GB"
    },
    {
     "value": "4",
     "label": "4 GB"
    },
    {
     "value": "6",
     "label": "6 GB"
    },
    {
     "value": "8",
     "label": "8 GB"
    },
    {
     "value": "12",
     "label": "12 GB"
    },
    {
     "value": "16",
     "label": "16 GB"
    }
   ]
  },
  "color": {
   "type": "select",
   "allow_other": true,
   "options": [
    {
     "value": "black",
     "label": "أسود"
    },
    {
     "value": "white",
     "label": "أبيض"
    },
    {
     "value": "silver",
     "label": "فضي"
    },
    {
     "value": "gray",
     "label": "رمادي"
    },
    {
     "value": "blue",
     "label": "أزرق"
    },
    {
     "value": "red",
     "label": "أحمر"
    },
    {
     "value": "green",
     "label": "أخضر"
    },
    {
     "value": "gold",
     "label": "ذهبي"
    },
    {
     "value": "pink",
     "label": "وردي"
    },
    {
     "value": "purple",
     "label": "بنفسجي"
    }
   ]
  },
  "sim_count": {
   "type": "select",
   "allow_other": false,
   "options": [
    {
     "value": "1",
     "label": "شريحة واحدة"
    },
    {
     "value": "2",
     "label": "شريحتان"
    }
   ]
  },
  "network": {
   "type": "select",
   "allow_other": false,
   "options": [
    {
     "value": "4g",
     "label": "4G"
    },
    {
     "value": "5g",
     "label": "5G"
    }
   ]
  }
 }
};
