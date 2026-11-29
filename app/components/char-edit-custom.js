import Component from '@ember/component';

export default Component.extend({
  tagName: '',
  
  didInsertElement: function() {
    this._super(...arguments);
    let self = this;
    this.set('updateCallback', function() { return self.onUpdate(); } );
  },
  
  onUpdate: function() {
    // Return a hash containing your data.  Character data will be in 'char'.  For example:
    // 
    // return { goals: this.get('char.custom.goals') };
    let data = { looking_for_rp_announce: this.get('char.custom.looking_for_rp_announce')
    };

    // Emblem of Ea: Custom Ares change: the familiar's picture, by its file name; blank clears it (pf2e)
    if (this.get('char.custom.pf2_familiar')) data.pf2_familiar_image = this.get('char.custom.pf2_familiar.image.name') || '';

    // Emblem of Ea: Custom Ares change: the companion's picture, by its file name; blank clears it (pf2e)
    if (this.get('char.custom.pf2_companion')) data.pf2_companion_image = this.get('char.custom.pf2_companion.image.name') || '';

    return data;
  }
});
