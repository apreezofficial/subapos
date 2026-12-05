<?php

return [
    // Prep stations. A paid order is split into one ticket per station; the order is Ready only when every ticket is Ready.
    'stations' => ['grill', 'wok', 'pots'],
    'default_station' => 'pots',
];
