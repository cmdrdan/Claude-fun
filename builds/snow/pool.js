/* Journeys that were measured beforehand (see test.mjs): whichever single layer you get wrong, at least a tenth of the ice looks different.
   One sign for each layer, highest first: p plate, r ribs, s star, o paddle, t twig, f fern. */
(function (root) {
'use strict';
const pool = {
  3: 'fos fot fps fpt frs fsf fsr fst ftf ftr fts ofr ofs oft osf ost otf otr ots pfr pfs pft psf pst ptf ptr pts rfo rfp rfr rfs rft ros rot rps rsf rso rsp rsr rst rtf rtr rts sfo sfp sfr sfs sft sos sot srs stf str sts tfo tfp tfr tfs tft tos tot trf tro trp trs trt tsf tsr tst'.split(' '),
  4: 'fofr fosr fpts frfp frsr frtr fstr ftft ftof ftsr ofos orps ortr osft osos ostf ostr osts otsp poft pror prtr ptft rfrs rfso rotf rots rpfr rpfs rsfp rstr rtrs sfps sftr sosr sros srpr stfr stpr strs stsf tptr trsr tstr'.split(' '),
  5: 'fpfsr fpotr frfor frsft frstf frtor fsfps ftotf ftptr ftstr orfor orftr ororo ortrs osptr otrpr otspr pfpft pfsfr posor prfos psofr psosr ptots rfsft rofor rorfs rorsr rpfos rpfrs rpftf rsfrs rsots rspfr rtfst rtfts rtors rtosr rtrpr sosft spfrs sprsr spsts sptrt srspr srsps srtst stfps stftr stpsr strps stsft tfoft tfpos tfstr toptr torts totos tprtr tptfr tsptf tsrpr tsrsr tstrt'.split(' '),
};
root.SnowPool = pool; if (typeof module !== 'undefined' && module.exports) module.exports = pool;
})(typeof globalThis !== 'undefined' ? globalThis : this);
