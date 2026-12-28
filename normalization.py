"""Dataset-specific vocabulary. Never persist arbitrary free text."""

import re
from functools import lru_cache

TERMS = {
    "leuprolide",
    "docetaxel",
    "epinephrine",
    "epoetin",
    "morphine",
    "heparin",
    "medroxyprogesterone",
    "alfentanil",
    "doxorubicin",
    "fentanyl",
    "furosemide",
    "oxaliplatin",
    "epirubicin",
    "propofol",
    "cefaclor",
    "ondansetron",
    "ciprofloxacin",
    "donepezil",
    "metformin",
    "amiodarone",
    "liraglutide",
    "sufentanil",
    "fulvestrant",
    "hyaluronidase-oysk",
    "acetaminophen",
    "allopurinol",
    "alteplase",
    "amlodipine",
    "amoxicillin",
    "ampicillin",
    "aspirin",
    "astemizole",
    "atorvastatin",
    "atropine",
    "captopril",
    "cefuroxime",
    "chlorpheniramine",
    "cisplatin",
    "clopidogrel",
    "colchicine",
    "cyclophosphamide",
    "diazepam",
    "digoxin",
    "doxycycline",
    "etonogestrel",
    "etoposide",
    "fluoxetine",
    "fexofenadine",
    "galantamine",
    "hydrochlorothiazide",
    "hydrocortisone",
    "ibuprofen",
    "isoflurane",
    "leucovorin",
    "levonorgestrel",
    "levothyroxine",
    "loratadine",
    "memantine",
    "meperidine",
    "mestranol",
    "methotrexate",
    "methylphenidate",
    "midazolam",
    "milnacipran",
    "nitrofurantoin",
    "naproxen",
    "nitroglycerin",
    "paclitaxel",
    "pancreatin",
    "phenazopyridine",
    "piperacillin",
    "rocuronium",
    "sertraline",
    "simvastatin",
    "tacrine",
    "tamoxifen",
    "terfenadine",
    "verapamil",
    "warfarin",
    "atomoxetine",
    "canagliflozin",
    "carvedilol",
    "cetirizine",
    "clonazepam",
    "cyclosporine",
    "desflurane",
    "diphenhydramine",
    "duloxetine",
    "exemestane",
    "letrozole",
    "lisinopril",
    "losartan",
    "neratinib",
    "palbociclib",
    "prednisone",
    "pregabalin",
    "remifentanil",
    "ribociclib",
    "sacubitril",
    "carbamazepine",
    "nicotine",
    "oxycodone",
    "fluticasone",
    "albuterol",
    "hydrocodone",
    "norelgestromin",
    "trastuzumab",
    "salmeterol",
    "dextromethorphan",
    "doxylamine",
    "clavulanate",
    "cholecalciferol",
    "norethynodrel",
    "tazobactam",
    "valsartan",
}
TERMS.update(
    [
        "ethinyl estradiol",
        "calcium carbonate",
        "sodium chloride",
        "insulin lispro",
        "insulin human",
        "penicillin g",
        "penicillin v",
        "vitamin b 12",
        "vitamin k",
        "zoledronic acid",
        "alendronic acid",
        "ferrous sulfate",
    ]
)
TERMS.update(
    {
        "dornase alfa",
        "norethindrone acetate",
        "norethindrone",
        "abemaciclib",
        "dienogest",
        "estradiol valerate",
        "ferrous fumarate",
        "drospirenone",
        "norgestimate",
    }
)
PATTERN = re.compile(
    r"(?<![a-z0-9])("
    + "|".join(map(re.escape, sorted(TERMS, key=len, reverse=True)))
    + r")(?![a-z0-9])"
)


@lru_cache(maxsize=4096)
def ingredients(description):
    text = " ".join(description.lower().split())
    direct = PATTERN.findall(text)
    for brand, names in BRANDS.items():
        if text == brand or text.startswith(brand + " "):
            return tuple(dict.fromkeys([*direct, *names]))
    return tuple(dict.fromkeys(direct))


# Product names found in the source. See TERMS.md for terminology checks.
BRANDS = {
    "levora": ("levonorgestrel", "ethinyl estradiol"),
    "seasonique": ("levonorgestrel", "ethinyl estradiol"),
    "norinyl 1+50": ("norethindrone", "mestranol"),
    "nuvaring": ("etonogestrel", "ethinyl estradiol"),
    "natazia": ("estradiol valerate", "dienogest"),
    "yaz": ("drospirenone", "ethinyl estradiol"),
    "estrostep fe": ("norethindrone acetate", "ethinyl estradiol", "ferrous fumarate"),
    "verzenio": ("abemaciclib",),
    "pulmozyme": ("dornase alfa",),
    "glucophage": ("metformin",),
    **dict.fromkeys(("kyleena", "liletta", "mirena"), ("levonorgestrel",)),
    **dict.fromkeys(("camila", "jolivette", "errin"), ("norethindrone",)),
    **dict.fromkeys(
        ("trinessa", "ortho tri-cyclen"), ("norgestimate", "ethinyl estradiol")
    ),
}
