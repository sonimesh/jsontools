'use strict';

const { withApi } = require('../lib/api');
const { handleTlsCert } = require('../server');

module.exports = withApi(handleTlsCert);
