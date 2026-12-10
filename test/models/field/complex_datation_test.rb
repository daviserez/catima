require "test_helper"

class Field::ComplexDatationTest < ActiveSupport::TestCase
  test "edit props pass the choice set format unencoded" do
    field = fields(:complex_datation)
    item = items(:complex_datation_choice_1_1_300).behaving_as_type

    choice_sets = field.edit_props(item: item)[:choiceSets]

    assert_equal ["YMD"], choice_sets.pluck(:format)
  end
end
